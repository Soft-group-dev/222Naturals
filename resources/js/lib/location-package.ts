import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cities, states } from 'virtual:uzbekistan-locations';

export interface LocationItem {
    isoCode: string;
    rawName: string;
    name: string;
    countryCode: string;
    latitude: number;
    longitude: number;
    cities: string[];
}

const STORAGE_KEY_LOCATION = '222naturals_city';
const STORAGE_KEY_MANUAL = '222naturals_city_manual';
const LOCATION_EVENT = '222naturals:location-updated';

/**
 * Clean state/region name returned by `country-state-city`
 * (e.g. "Tashkent Region" -> "Tashkent", "Samarqand Region" -> "Samarqand", etc.)
 */
function formatPackageStateName(rawName: string): string {
    return rawName
        .replace(/\b(Region|Province|Autonomous Republic|City)\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Build the location picker from the Uzbekistan subset of `country-state-city`.
 */
function getPackageLocations(): LocationItem[] {
    const seenNames = new Set<string>();
    const result: LocationItem[] = [];

    for (const st of states) {
        const cleanName = formatPackageStateName(st.name);
        if (!cleanName || seenNames.has(cleanName.toLowerCase())) {
            continue;
        }
        seenNames.add(cleanName.toLowerCase());

        const stateCities = cities.filter(
            (city) => city.stateCode === st.isoCode,
        );
        const lat =
            Number(st.latitude) || Number(stateCities[0]?.latitude) || 0;
        const lon =
            Number(st.longitude) || Number(stateCities[0]?.longitude) || 0;

        result.push({
            isoCode: st.isoCode,
            rawName: st.name,
            name: cleanName,
            countryCode: st.countryCode,
            latitude: lat,
            longitude: lon,
            cities: stateCities.map((c) => c.name),
        });
    }

    return result;
}

/**
 * Match a free-text string (from IP geolocation or reverse geocoding) against
 * the states and cities loaded from `country-state-city`.
 */
export function matchPackageLocationByText(
    rawText: string | undefined | null,
    locations: LocationItem[],
): LocationItem | null {
    if (!rawText) return null;
    const norm = rawText.toLowerCase().trim();
    if (!norm) return null;

    // 1. Direct match on state name or rawName or isoCode
    for (const loc of locations) {
        const n = loc.name.toLowerCase();
        const r = loc.rawName.toLowerCase();
        if (
            norm === loc.isoCode.toLowerCase() ||
            norm.includes(n) ||
            n.includes(norm) ||
            norm.includes(r)
        ) {
            return loc;
        }
    }

    // 2. Match against any city belonging to that state in `country-state-city`
    for (const loc of locations) {
        for (const city of loc.cities) {
            const c = city.toLowerCase();
            if (c.length >= 3 && (norm.includes(c) || c.includes(norm))) {
                return loc;
            }
        }
    }

    return null;
}

/**
 * Haversine distance in kilometers between two coordinates.
 */
function haversineKm(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Match GPS coordinates against `country-state-city` city & state coordinates.
 */
export function matchPackageLocationByCoords(
    lat: number,
    lon: number,
    locations: LocationItem[],
): LocationItem | null {
    if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        locations.length === 0
    ) {
        return null;
    }

    // First check closest city in `country-state-city` for high precision
    let closestCityStateCode: string | null = null;
    let bestCityDist = Infinity;

    for (const city of cities) {
        const cLat = Number(city.latitude);
        const cLon = Number(city.longitude);
        if (!Number.isFinite(cLat) || !Number.isFinite(cLon)) continue;
        const d = haversineKm(lat, lon, cLat, cLon);
        if (d < bestCityDist) {
            bestCityDist = d;
            closestCityStateCode = city.stateCode;
        }
    }

    if (closestCityStateCode) {
        const byCode = locations.find(
            (l) => l.isoCode === closestCityStateCode,
        );
        if (byCode) return byCode;
    }

    // Fallback to closest state centroid from `country-state-city`
    let bestState = locations[0];
    let bestStateDist = Infinity;
    for (const loc of locations) {
        if (!loc.latitude && !loc.longitude) continue;
        const d = haversineKm(lat, lon, loc.latitude, loc.longitude);
        if (d < bestStateDist) {
            bestStateDist = d;
            bestState = loc;
        }
    }

    return bestState;
}

/**
 * Automatically detect the user's location using GPS + Reverse Geocoding + IP Geolocation,
 * resolving strictly to a `LocationItem` from `country-state-city`.
 */
export async function detectLocationFromPackage(
    locations: LocationItem[],
    forceGps = false,
): Promise<LocationItem | null> {
    if (typeof window === 'undefined' || locations.length === 0) {
        return null;
    }

    const resolveGps = (): Promise<LocationItem | null> =>
        new Promise((resolve) => {
            if (!('geolocation' in navigator)) {
                resolve(null);
                return;
            }
            navigator.geolocation.getCurrentPosition(
                async (pos) => {
                    const { latitude, longitude } = pos.coords;
                    try {
                        const res = await fetch(
                            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=10&accept-language=en`,
                        );
                        if (res.ok) {
                            const data = await res.json();
                            const addr = data?.address || {};
                            const textCandidate = [
                                addr.state,
                                addr.city,
                                addr.town,
                                addr.county,
                                addr.state_district,
                                data?.display_name,
                            ]
                                .filter(Boolean)
                                .join(' ');
                            const matched = matchPackageLocationByText(
                                textCandidate,
                                locations,
                            );
                            if (matched) {
                                resolve(matched);
                                return;
                            }
                        }
                    } catch {}
                    resolve(
                        matchPackageLocationByCoords(
                            latitude,
                            longitude,
                            locations,
                        ),
                    );
                },
                () => resolve(null),
                {
                    enableHighAccuracy: false,
                    timeout: forceGps ? 7000 : 4000,
                    maximumAge: 600000,
                },
            );
        });

    if (forceGps) {
        const gpsMatch = await resolveGps();
        if (gpsMatch) return gpsMatch;
    }

    // IP Geolocation providers matched strictly against `country-state-city`
    const ipEndpoints = [
        'https://ipwho.is/',
        'https://ipapi.co/json/',
        'https://get.geojs.io/v1/ip/geo.json',
    ];

    for (const url of ipEndpoints) {
        try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 3500);
            const res = await fetch(url, { signal: ctrl.signal });
            clearTimeout(timer);
            if (!res.ok) continue;
            const data = await res.json();

            const rawRegion = [
                data.region,
                data.region_name,
                data.city,
                data.region_code,
            ]
                .filter(Boolean)
                .join(' ');
            const matchedByText = matchPackageLocationByText(
                rawRegion,
                locations,
            );
            if (matchedByText) return matchedByText;

            const lat = Number(data.latitude ?? data.lat);
            const lon = Number(data.longitude ?? data.lon);
            if (Number.isFinite(lat) && Number.isFinite(lon)) {
                const matchedByCoords = matchPackageLocationByCoords(
                    lat,
                    lon,
                    locations,
                );
                if (matchedByCoords) return matchedByCoords;
            }
        } catch {}
    }

    if (!forceGps) {
        const gpsFallback = await resolveGps();
        if (gpsFallback) return gpsFallback;
    }

    return locations[0] || null;
}

/**
 * Shared React Hook for accessing all locations from `country-state-city`
 * and automatically detecting / syncing the active location across the entire app.
 */
export function useLocationPackage() {
    const locations = useMemo(getPackageLocations, []);
    const defaultLocName = locations[0]?.name || '';

    const [locationName, setLocationName] = useState<string>(() => {
        if (typeof window === 'undefined') return defaultLocName;
        try {
            const saved = localStorage.getItem(STORAGE_KEY_LOCATION);
            if (saved) {
                const valid = matchPackageLocationByText(saved, locations);
                if (valid) return valid.name;
            }
        } catch {}
        return defaultLocName;
    });

    const [detecting, setDetecting] = useState<boolean>(false);
    const detectionRequest = useRef(0);

    const selectLocation = useCallback(
        (nextName: string, isManual = true) => {
            detectionRequest.current++;
            setDetecting(false);
            const matched = matchPackageLocationByText(nextName, locations);
            const resolvedName = matched ? matched.name : nextName;
            setLocationName(resolvedName);
            try {
                localStorage.setItem(STORAGE_KEY_LOCATION, resolvedName);
                if (isManual) {
                    localStorage.setItem(STORAGE_KEY_MANUAL, '1');
                } else {
                    localStorage.removeItem(STORAGE_KEY_MANUAL);
                }
                window.dispatchEvent(
                    new CustomEvent(LOCATION_EVENT, { detail: resolvedName }),
                );
            } catch {}
        },
        [locations],
    );

    const detectLocation = useCallback(
        async (forceGps = false) => {
            const request = ++detectionRequest.current;
            setDetecting(true);
            try {
                const detected = await detectLocationFromPackage(
                    locations,
                    forceGps,
                );
                if (detected && request === detectionRequest.current) {
                    selectLocation(detected.name, forceGps);
                }
            } finally {
                if (request === detectionRequest.current) {
                    setDetecting(false);
                }
            }
        },
        [locations, selectLocation],
    );

    useEffect(() => {
        if (typeof window === 'undefined') return;

        const onLocationUpdated = (e: Event) => {
            const custom = e as CustomEvent<string>;
            if (custom.detail) {
                setLocationName(custom.detail);
            }
        };
        window.addEventListener(LOCATION_EVENT, onLocationUpdated);

        try {
            const isManual = localStorage.getItem(STORAGE_KEY_MANUAL) === '1';
            const saved = localStorage.getItem(STORAGE_KEY_LOCATION);
            const validSaved = saved
                ? matchPackageLocationByText(saved, locations)
                : null;
            if (!isManual || !validSaved) {
                void detectLocation(false);
            } else if (validSaved && validSaved.name !== locationName) {
                setLocationName(validSaved.name);
            }
        } catch {
            void detectLocation(false);
        }

        return () => {
            window.removeEventListener(LOCATION_EVENT, onLocationUpdated);
        };
    }, [locations]);

    const currentLocationItem = useMemo(
        () =>
            locations.find((l) => l.name === locationName) ||
            locations[0] ||
            null,
        [locations, locationName],
    );

    return {
        locations,
        locationNames: useMemo(() => locations.map((l) => l.name), [locations]),
        city: locationName,
        currentLocation: currentLocationItem,
        detecting,
        selectLocation,
        detectLocation,
    };
}
