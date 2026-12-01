/// <reference types="vite/client" />

declare module 'virtual:uzbekistan-locations' {
    import type { ICity, IState } from 'country-state-city';

    export const states: IState[];
    export const cities: ICity[];
}
