export const paymentMethods = {
    invoice: {
        title: 'Hisob bo‘yicha',
        description:
            'Rekvizitlarni sotuvchidan olib, moliya bo‘limi orqali tasdiqlaysiz.',
    },
    bank_transfer: {
        title: 'Bank o‘tkazmasi',
        description:
            'Buyurtmadan keyin bank rekvizitlari va to‘lov summasi ko‘rsatiladi.',
    },
    payme: {
        title: 'Payme',
        description:
            'Moliya bo‘limi yuborgan rasmiy Payme sahifasida to‘laysiz.',
    },
    click: {
        title: 'CLICK',
        description:
            'Moliya bo‘limi yuborgan rasmiy CLICK sahifasida to‘laysiz.',
    },
} as const;

export const deliveryMethods = {
    courier: 'Kuryer orqali',
    pickup: 'Olib ketish',
    digital: 'Elektron yetkazish',
} as const;

export type PaymentMethod = keyof typeof paymentMethods;
export type DeliveryMethod = keyof typeof deliveryMethods;

export type CheckoutOptions = {
    payment_methods: Record<PaymentMethod, boolean>;
    pickup_address: string | null;
};

export type CheckoutReceipt = {
    reference: string;
    payment_method: PaymentMethod;
    delivery_method: DeliveryMethod;
    customer: string;
    phone: string;
    email: string;
    address: string | null;
    note: string | null;
    bank_details: string | null;
    payment_url: string | null;
    payment_reference: string | null;
    total: string;
    currency: string | null;
    orders: {
        id: number;
        order_code: string;
        item_title: string;
        status: string;
        total_amount: string;
        currency: string;
    }[];
};
