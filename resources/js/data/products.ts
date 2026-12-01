export interface Product {
    id: number;
    name: string;
    category: string;
    subtitle: string;
    price: number;
    oldPrice?: number;
    rating: number;
    reviewsCount: number;
    badge?: string;
    badgeColor?: string;
    volume: string;
    description: string;
    benefits: string[];
    usage: string;
    gradient: string;
    iconEmoji: string;
    inStock: boolean;
}

export const CATEGORIES = [
    { id: 'all', name: 'Barcha mahsulotlar', icon: '✨' },
    { id: 'honey', name: 'Tog‘ asali & Propolis', icon: '🍯' },
    { id: 'oils', name: 'Sovuq siqim yog‘lar', icon: '🌿' },
    { id: 'teas', name: 'Shifobaxsh giyohlar & choylar', icon: '🫖' },
    { id: 'superfoods', name: 'Superfoodlar & urug‘lar', icon: '🌱' },
    { id: 'skincare', name: 'Tabiiy kosmetika & malhamlar', icon: '🧴' },
] as const;

export const PRODUCTS: Product[] = [
    {
        id: 1,
        name: 'Tog‘ Gul Asali (Toza 100%)',
        category: 'honey',
        subtitle: 'Chotqol tog‘larining noyob yovvoyi gullaridan',
        price: 120000,
        oldPrice: 145000,
        rating: 4.9,
        reviewsCount: 142,
        badge: 'Top Sotuv',
        badgeColor: 'bg-amber-500 text-white',
        volume: '1000 g (1 kg)',
        description:
            'Baland tog‘ qir-adirlarida to‘plangan mutlaqo toza, shakar va kimyoviy qo‘shimchalardan xoli sof tabiiy asal. Yuqori diastaza soni va boy vitaminlar manbai.',
        benefits: [
            'Immunitetni mustahkamlaydi',
            'Oshqozon-ichak faoliyatini yaxshilaydi',
            'Kuch-quvvat va energiya bag‘ishlaydi',
        ],
        usage: 'Har kuni ertalab och qoringa 1 choy qoshiq iliq suv bilan qabul qilish tavsiya etiladi.',
        gradient:
            'from-amber-100 to-amber-200 dark:from-amber-950/40 dark:to-amber-900/40',
        iconEmoji: '🍯',
        inStock: true,
    },
    {
        id: 2,
        name: 'Efiopiya Qora Sedana Yog‘i',
        category: 'oils',
        subtitle: '1-sovuq siqim, filtrlanmagan 100% toza',
        price: 95000,
        oldPrice: 115000,
        rating: 5.0,
        reviewsCount: 238,
        badge: 'Organik',
        badgeColor: 'bg-emerald-600 text-white',
        volume: '250 ml',
        description:
            'Eng sara Efiopiya qora sedana urug‘laridan yog‘och pressda sovuq siqim usulida tayyorlangan. Qizdirilmagan, barcha biologik faol moddalari to‘liq saqlangan.',
        benefits: [
            'Tabiiy antibiotik va antioksidant',
            'Nafas yo‘llari va o‘pkani tozalaydi',
            'Qon bosimi va qand miqdorini me’yorlashtiradi',
        ],
        usage: 'Kattalar uchun kuniga 1 choy qoshiq, ovqatdan 20 daqiqa oldin.',
        gradient:
            'from-zinc-100 to-zinc-200 dark:from-zinc-900 dark:to-zinc-800',
        iconEmoji: '🌿',
        inStock: true,
    },
    {
        id: 3,
        name: 'Tog‘ Kiyiko‘ti & Na’matak Choyi',
        category: 'teas',
        subtitle: 'Alp yaylovlarida qo‘lda terilgan shifobaxsh giyohlar',
        price: 45000,
        oldPrice: 55000,
        rating: 4.8,
        reviewsCount: 89,
        badge: 'Yangi',
        badgeColor: 'bg-teal-600 text-white',
        volume: '150 g',
        description:
            'Zomin va Bo‘stonliq tog‘larining ekologik toza hududlarida yoz o‘rtasida qo‘lda terilgan kiyiko‘ti, na’matak mevalari va yalpiz aralashmasi.',
        benefits: [
            'Nerv tizimini tinchlantiradi va uyquni yaxshilaydi',
            'Shamollash va grippda yordam beradi',
            'Yoqimli tabiiy tog‘ xushbo‘yligi',
        ],
        usage: '1 osh qoshiq giyohni 500 ml qaynoq suvda 10-15 daqiqa damlab ichiladi.',
        gradient:
            'from-emerald-50 to-emerald-100 dark:from-emerald-950/40 dark:to-emerald-900/40',
        iconEmoji: '🫖',
        inStock: true,
    },
    {
        id: 4,
        name: 'Tog‘ Propolisi Nastoykasi',
        category: 'honey',
        subtitle: 'Tabiiy himoya va kuchli antiseptik vosita',
        price: 65000,
        rating: 4.9,
        reviewsCount: 110,
        badge: 'Kafolatlangan',
        badgeColor: 'bg-amber-600 text-white',
        volume: '50 ml',
        description:
            'Tog‘ arilari ishlab chiqargan sof propolisning 20% li tozalangan konsentrati. Tomoq og‘rig‘i va infeksiyalarga qarshi tabiiy qalqon.',
        benefits: [
            'Og‘iz bo‘shlig‘i va milk yallig‘lanishini davolaydi',
            'Virus va bakteriyalarga qarshi samarali',
            'Yaralarni tez bitishini ta’minlaydi',
        ],
        usage: 'Yarim stakan iliq suvga 10-15 tomchi tomizib chayqash yoki ichish tavsiya qilinadi.',
        gradient:
            'from-orange-100 to-amber-100 dark:from-amber-950/30 dark:to-orange-950/30',
        iconEmoji: '🐝',
        inStock: true,
    },
    {
        id: 5,
        name: 'Organik Zig‘ir Yog‘i (Flaxseed Oil)',
        category: 'oils',
        subtitle: 'Omega-3 va Omega-6 yog‘ kislotalariga o‘ta boy',
        price: 55000,
        oldPrice: 70000,
        rating: 4.7,
        reviewsCount: 76,
        badge: 'Chegirma',
        badgeColor: 'bg-rose-500 text-white',
        volume: '500 ml',
        description:
            'Yuqori sifatli zig‘ir donlaridan yangi siqib olingan sarg‘ish, to‘yimli yog‘. Yurak va tomirlar salomatligi uchun ajralmas mahsulot.',
        benefits: [
            'Xolesterin miqdorini pasaytiradi',
            'Teri va sochlarga elastiklik beradi',
            'Miya faoliyatini rag‘batlantiradi',
        ],
        usage: 'Kuniga 1 osh qoshiq salatlarga yoki to‘g‘ridan-to‘g‘ri iste’mol qilish mumkin.',
        gradient:
            'from-yellow-50 to-amber-100 dark:from-amber-950/30 dark:to-yellow-950/30',
        iconEmoji: '🌾',
        inStock: true,
    },
    {
        id: 6,
        name: 'Oq Chiyali Organik Chia Urug‘i',
        category: 'superfoods',
        subtitle: 'Kletchatka, kalsiy va oqsilga boy superfood',
        price: 75000,
        rating: 4.9,
        reviewsCount: 94,
        badge: 'Superfood',
        badgeColor: 'bg-purple-600 text-white',
        volume: '350 g',
        description:
            'To‘yimli va uzoq vaqt to‘qlik hissini beruvchi tabiiy chia urug‘lari. Ozishni xohlovchilar va sportchilar uchun ideal qo‘shimcha.',
        benefits: [
            'Ovqat hazm qilish tizimini tozalaydi',
            'Suyaklarni mustahkamlaydi',
            'Metabolizmni tezlashtiradi',
        ],
        usage: 'Sut, qatiq, smuzi yoki salatlarga 1 osh qoshiq qo‘shib 10 daqiqadan so‘ng iste’mol qilinadi.',
        gradient:
            'from-purple-50 to-indigo-100 dark:from-purple-950/30 dark:to-indigo-950/30',
        iconEmoji: '🌱',
        inStock: true,
    },
    {
        id: 7,
        name: 'Lavanda & Moychechak Tungi Balzam',
        category: 'skincare',
        subtitle: '100% tabiiy mumiya va efir moylari bilan',
        price: 85000,
        oldPrice: 105000,
        rating: 4.9,
        reviewsCount: 63,
        badge: 'Organik',
        badgeColor: 'bg-emerald-600 text-white',
        volume: '60 ml',
        description:
            'Tabiiy asal mumi, bodom yog‘i, lavanda va moychechak efir moylari aralashmasidan tayyorlangan yumshatuvchi shifobaxsh tungi krem-balzam.',
        benefits: [
            'Quruq terini chuqur oziqlantiradi',
            'Yallig‘lanish va qichishishni ketkazadi',
            'Tinchlantiruvchi xushbo‘y aromaterapiya beradi',
        ],
        usage: 'Uyqudan oldin yuz, bo‘yin yoki qo‘l terisiga yupqa qatlam qilib surtiladi.',
        gradient:
            'from-violet-50 to-purple-100 dark:from-violet-950/30 dark:to-purple-950/30',
        iconEmoji: '🧴',
        inStock: true,
    },
    {
        id: 8,
        name: 'Toza Tog‘ Mumiyasi (Shilajit)',
        category: 'superfoods',
        subtitle: 'Tian-Shan tog‘laridan olingan tozalangan qora mumiya',
        price: 135000,
        oldPrice: 160000,
        rating: 5.0,
        reviewsCount: 182,
        badge: 'Noyob',
        badgeColor:
            'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900',
        volume: '50 g',
        description:
            '85 dan ortiq foydali minerallar va fulv kislotasiga ega bo‘lgan asriy tog‘ minerali. Suyak sinishi, bo‘g‘im og‘riqlari va organizmni yoshartirishda tengi yo‘q.',
        benefits: [
            'Suyak va tog‘ay to‘qimalarini tez tiklaydi',
            'Gemoglobinni oshiradi va qonni tozalaydi',
            'Surunkali charchoqni ketkazadi',
        ],
        usage: 'Bug‘doy donasidek miqdorni (0.2 g) iliq sut yoki suvda eritib ichiladi.',
        gradient:
            'from-stone-100 to-stone-200 dark:from-stone-900 dark:to-stone-800',
        iconEmoji: '🏔️',
        inStock: true,
    },
];

export const TESTIMONIALS = [
    {
        id: 1,
        author: 'Gulnora Karimova',
        role: 'Doimiy xaridor, Toshkent',
        avatarText: 'GK',
        rating: 5,
        text: '222Naturals-dan qora sedana yog‘i va tog‘ asali oldik. Sifatiga gap yo‘q, haqiqiy tabiiyligi hididan va ta’midan bilinadi. Bolalarim qishda shamollashmadi!',
    },
    {
        id: 2,
        author: 'Shuhrat Bekmurodov',
        role: 'Samarqand',
        avatarText: 'SB',
        rating: 5,
        text: 'Mumiya va kiyiko‘ti choyiga buyurtma bergandim. Ertasiga Toshkentdan Samarqandga yetkazib berishdi. Qadoqlanishi ham juda chiroyli va qulay.',
    },
    {
        id: 3,
        author: 'Dilnoza Oripova',
        role: 'Farg‘ona',
        avatarText: 'DO',
        rating: 5,
        text: 'Lavanda balzami va chia urug‘lari ajoyib! Dorixonalardagi kimyoviy dorilardan ko‘ra, mana shunday sof tog‘ mahsulotlari bilan sog‘liqni tiklash ming marta afzal.',
    },
];
