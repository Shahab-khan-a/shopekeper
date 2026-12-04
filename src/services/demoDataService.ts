import { Product, CustomerKhata, ShopSettings, CompleteSaleInput, CartItem } from '@/types';
import { HeldCart } from '@/components/HeldCartsModal';

export const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'prod_shan_masala',
    name: 'Shan Bombay Biryani Masala 50g',
    nameUrdu: 'شان بمبئی بریانی مصالحہ',
    price: 140,
    costPrice: 115,
    stock: 55,
    category: 'Spices',
    unit: 'packet',
    barcode: '896400000101',
    image: 'prod_shan_masala',
    imageUri: 'prod_shan_masala',
    createdAt: Date.now() - 30 * 86400000,
    updatedAt: Date.now(),
    syncStatus: 'synced',
  },
  {
    id: 'prod_olpers_milk',
    name: "Olper's Milk 1 Litre Full Cream",
    nameUrdu: 'اولپرز دودھ 1 لیٹر',
    price: 290,
    costPrice: 255,
    stock: 50,
    category: 'Dairy',
    unit: 'litre',
    barcode: '896400000202',
    image: 'prod_olpers_milk',
    imageUri: 'prod_olpers_milk',
    createdAt: Date.now() - 25 * 86400000,
    updatedAt: Date.now(),
    syncStatus: 'synced',
  },
  {
    id: 'prod_tapal_tea',
    name: 'Tapal Danedar Tea 950g Pack',
    nameUrdu: 'تپال دانے دار چائے 950 گرام',
    price: 1550,
    costPrice: 1380,
    stock: 35,
    category: 'Kiryana',
    unit: 'packet',
    barcode: '896400000303',
    image: 'prod_tapal_tea',
    imageUri: 'prod_tapal_tea',
    createdAt: Date.now() - 20 * 86400000,
    updatedAt: Date.now(),
    syncStatus: 'synced',
  },
  {
    id: 'prod_habib_oil',
    name: 'Habib Cooking Oil 5 Litre Can',
    nameUrdu: 'حبیب ککنگ آئل 5 لیٹر کین',
    price: 2650,
    costPrice: 2400,
    stock: 25,
    category: 'Grocery',
    unit: 'litre',
    barcode: '896400000404',
    image: 'prod_habib_oil',
    imageUri: 'prod_habib_oil',
    createdAt: Date.now() - 18 * 86400000,
    updatedAt: Date.now(),
    syncStatus: 'synced',
  },
  {
    id: 'prod_pepsi_15l',
    name: 'Pepsi 1.5 Litre Bottle',
    nameUrdu: 'پیپسی 1.5 لیٹر بوتل',
    price: 180,
    costPrice: 150,
    stock: 45,
    category: 'Beverages',
    unit: 'piece',
    barcode: '896400000505',
    image: 'prod_pepsi_15l',
    imageUri: 'prod_pepsi_15l',
    createdAt: Date.now() - 15 * 86400000,
    updatedAt: Date.now(),
    syncStatus: 'synced',
  },
  {
    id: 'prod_lays_masala',
    name: 'Lays French Cheese Large 60g',
    nameUrdu: 'لیز فرینچ چیز 60 گرام',
    price: 100,
    costPrice: 82,
    stock: 60,
    category: 'Snacks',
    unit: 'packet',
    barcode: '896400000606',
    image: 'prod_lays_masala',
    imageUri: 'prod_lays_masala',
    createdAt: Date.now() - 12 * 86400000,
    updatedAt: Date.now(),
    syncStatus: 'synced',
  },
  {
    id: 'prod_rooh_afza',
    name: 'Rooh Afza Syrup 800ml Bottle',
    nameUrdu: 'روح افزا 800 ملی لیٹر',
    price: 420,
    costPrice: 360,
    stock: 25,
    category: 'Beverages',
    unit: 'piece',
    barcode: '896400000707',
    image: 'prod_rooh_afza',
    imageUri: 'prod_rooh_afza',
    createdAt: Date.now() - 10 * 86400000,
    updatedAt: Date.now(),
    syncStatus: 'synced',
  },
  {
    id: 'prod_national_ketchup',
    name: 'National Tomato Ketchup 500g Pouch',
    nameUrdu: 'نیشنل ٹماٹو کیچپ 500 گرام',
    price: 320,
    costPrice: 275,
    stock: 30,
    category: 'Grocery',
    unit: 'packet',
    barcode: '896400000808',
    image: 'prod_national_ketchup',
    imageUri: 'prod_national_ketchup',
    createdAt: Date.now() - 8 * 86400000,
    updatedAt: Date.now(),
    syncStatus: 'synced',
  },
  {
    id: 'prod_dawn_bread',
    name: 'Dawn Plain Bread Family Size',
    nameUrdu: 'ڈان پلین بریڈ فیملی سائز',
    price: 210,
    costPrice: 180,
    stock: 35,
    category: 'Bakery',
    unit: 'piece',
    barcode: '896400000909',
    image: 'prod_dawn_bread',
    imageUri: 'prod_dawn_bread',
    createdAt: Date.now() - 5 * 86400000,
    updatedAt: Date.now(),
    syncStatus: 'synced',
  },
  {
    id: 'prod_lux_soap',
    name: 'Lux Velvet Touch Soap 140g',
    nameUrdu: 'لکس صابن 140 گرام',
    price: 160,
    costPrice: 135,
    stock: 50,
    category: 'Personal Care',
    unit: 'piece',
    barcode: '896400001010',
    image: 'prod_lux_soap',
    imageUri: 'prod_lux_soap',
    createdAt: Date.now() - 2 * 86400000,
    updatedAt: Date.now(),
    syncStatus: 'synced',
  },
  {
    id: 'prod_surf_excel',
    name: 'Surf Excel Quick Wash 1kg',
    nameUrdu: 'سرف ایکسل 1 کلو',
    price: 680,
    costPrice: 590,
    stock: 30,
    category: 'Kiryana',
    unit: 'packet',
    barcode: '896400001111',
    image: 'prod_surf_excel',
    imageUri: 'prod_surf_excel',
    createdAt: Date.now() - 14 * 86400000,
    updatedAt: Date.now(),
    syncStatus: 'synced',
  },
  {
    id: 'prod_dalda_ghee',
    name: 'Dalda Banaspati Ghee 1kg Pouch',
    nameUrdu: 'ڈالڈا بناسپتی گھی 1 کلو',
    price: 540,
    costPrice: 485,
    stock: 35,
    category: 'Grocery',
    unit: 'packet',
    barcode: '896400001212',
    image: 'prod_dalda_ghee',
    imageUri: 'prod_dalda_ghee',
    createdAt: Date.now() - 16 * 86400000,
    updatedAt: Date.now(),
    syncStatus: 'synced',
  },
  {
    id: 'prod_everyday_milk',
    name: 'Nestle Everyday Tea Whitener 400g',
    nameUrdu: 'نیسلے ایوری ڈے چائے وائٹنر 400 گرام',
    price: 640,
    costPrice: 565,
    stock: 30,
    category: 'Dairy',
    unit: 'packet',
    barcode: '896400001313',
    image: 'prod_everyday_milk',
    imageUri: 'prod_everyday_milk',
    createdAt: Date.now() - 19 * 86400000,
    updatedAt: Date.now(),
    syncStatus: 'synced',
  },
  {
    id: 'prod_kolson_macaroni',
    name: 'Kolson Macaroni Elbow 400g',
    nameUrdu: 'کولسن میکرونی 400 گرام',
    price: 240,
    costPrice: 195,
    stock: 2, // Low stock triggers visual alert in dashboard!
    category: 'Grocery',
    unit: 'packet',
    barcode: '896400001414',
    image: 'prod_kolson_macaroni',
    imageUri: 'prod_kolson_macaroni',
    createdAt: Date.now() - 22 * 86400000,
    updatedAt: Date.now(),
    syncStatus: 'synced',
  },
  {
    id: 'prod_dettol_liquid',
    name: 'Dettol Antiseptic Liquid 250ml',
    nameUrdu: 'ڈیٹول اینٹی سیپٹک لیکوڈ 250 ملی',
    price: 490,
    costPrice: 420,
    stock: 3, // Low stock triggers visual alert in dashboard!
    category: 'Personal Care',
    unit: 'piece',
    barcode: '896400001515',
    image: 'prod_dettol_liquid',
    imageUri: 'prod_dettol_liquid',
    createdAt: Date.now() - 26 * 86400000,
    updatedAt: Date.now(),
    syncStatus: 'synced',
  },
  {
    id: 'prod_super_basmati',
    name: 'Super Kernel Basmati Rice 5kg',
    nameUrdu: 'سپر کرنل باسمتی چاول 5 کلو',
    price: 1950,
    costPrice: 1720,
    stock: 30,
    category: 'Kiryana',
    unit: 'packet',
    barcode: '896400001616',
    image: 'prod_super_basmati',
    imageUri: 'prod_super_basmati',
    createdAt: Date.now() - 28 * 86400000,
    updatedAt: Date.now(),
    syncStatus: 'synced',
  },
];

export const SAMPLE_KHATA: CustomerKhata[] = [
  // ── UNSETTLED / PENDING (Customers with outstanding Udhaar) ──
  {
    id: 'cust_tariq_mahmood',
    name: 'Tariq Mahmood (Street 4)',
    nameUrdu: 'طارق محمود (گلی نمبر 4)',
    phone: '03001234567',
    address: 'House #42, Block C, Satellite Town',
    totalDebt: 3450,
    balance: 3450,
    lastUpdated: Date.now() - 3600000 * 4,
    syncStatus: 'synced',
    transactions: [
      {
        id: 'tx_tm_1',
        customerId: 'cust_tariq_mahmood',
        date: new Date(Date.now() - 86400000 * 5).toISOString(),
        type: 'credit',
        amount: 4500,
        note: 'Monthly ration & cooking oil on credit',
      },
      {
        id: 'tx_tm_2',
        customerId: 'cust_tariq_mahmood',
        date: new Date(Date.now() - 86400000 * 2).toISOString(),
        type: 'payment',
        amount: 1050,
        note: 'Cash repayment received via EasyPaisa',
      },
    ],
  },
  {
    id: 'cust_muhammad_ali',
    name: 'Muhammad Ali (Tailor Shop)',
    nameUrdu: 'محمد علی (درزی)',
    phone: '03219876543',
    address: 'Shop 12, Main Bazaar',
    totalDebt: 1820,
    balance: 1820,
    lastUpdated: Date.now() - 3600000 * 8,
    syncStatus: 'synced',
    transactions: [
      {
        id: 'tx_ma_1',
        customerId: 'cust_muhammad_ali',
        date: new Date(Date.now() - 86400000 * 6).toISOString(),
        type: 'credit',
        amount: 2500,
        note: 'Tea, sugar & spices for workshop',
      },
      {
        id: 'tx_ma_2',
        customerId: 'cust_muhammad_ali',
        date: new Date(Date.now() - 86400000 * 1).toISOString(),
        type: 'payment',
        amount: 680,
        note: 'Partial cash payment',
      },
    ],
  },
  {
    id: 'cust_choudhry_usman',
    name: 'Choudhry Usman',
    nameUrdu: 'چوہدری عثمان',
    phone: '03335554433',
    address: 'Farm House #7, Green Acres',
    totalDebt: 850,
    balance: 850,
    lastUpdated: Date.now() - 86400000 * 3,
    syncStatus: 'synced',
    transactions: [
      {
        id: 'tx_cu_1',
        customerId: 'cust_choudhry_usman',
        date: new Date(Date.now() - 86400000 * 3).toISOString(),
        type: 'credit',
        amount: 850,
        note: 'Beverages and snacks for guests',
      },
    ],
  },

  // ── SETTLED / CLEAR (Customers who fully paid their debt - 0 balance) ──
  {
    id: 'cust_haji_rehman',
    name: 'Haji Abdul Rehman',
    nameUrdu: 'حاجی عبد الرحمٰن',
    phone: '03456789012',
    address: 'House #18, Garden Colony',
    totalDebt: 0,
    balance: 0,
    lastUpdated: Date.now() - 86400000 * 1,
    syncStatus: 'synced',
    transactions: [
      {
        id: 'tx_hr_1',
        customerId: 'cust_haji_rehman',
        date: new Date(Date.now() - 86400000 * 6).toISOString(),
        type: 'credit',
        amount: 3500,
        note: 'Ghee & Basmati rice purchase on credit',
      },
      {
        id: 'tx_hr_2',
        customerId: 'cust_haji_rehman',
        date: new Date(Date.now() - 86400000 * 3).toISOString(),
        type: 'payment',
        amount: 2000,
        note: 'First installment paid at counter',
      },
      {
        id: 'tx_hr_3',
        customerId: 'cust_haji_rehman',
        date: new Date(Date.now() - 86400000 * 1).toISOString(),
        type: 'payment',
        amount: 1500,
        note: 'Full settlement - remaining balance cleared',
      },
    ],
  },
  {
    id: 'cust_bilal_ahmed',
    name: 'Bilal Ahmed (Electrician)',
    nameUrdu: 'بلال احمد (الیکٹریشن)',
    phone: '03123456789',
    address: 'Gali 2, Railway Road',
    totalDebt: 0,
    balance: 0,
    lastUpdated: Date.now() - 3600000 * 12,
    syncStatus: 'synced',
    transactions: [
      {
        id: 'tx_ba_1',
        customerId: 'cust_bilal_ahmed',
        date: new Date(Date.now() - 86400000 * 4).toISOString(),
        type: 'credit',
        amount: 1150,
        note: 'Soap, tea & general kiryana',
      },
      {
        id: 'tx_ba_2',
        customerId: 'cust_bilal_ahmed',
        date: new Date(Date.now() - 3600000 * 12).toISOString(),
        type: 'payment',
        amount: 1150,
        note: 'Full payment received via JazzCash',
      },
    ],
  },
  {
    id: 'cust_rashid_minhas',
    name: 'Rashid Minhas (School Teacher)',
    nameUrdu: 'راشد منہاس (ٹیچر)',
    phone: '03341122334',
    address: 'House #5, Officers Colony',
    totalDebt: 0,
    balance: 0,
    lastUpdated: Date.now() - 86400000 * 2,
    syncStatus: 'synced',
    transactions: [
      {
        id: 'tx_rm_1',
        customerId: 'cust_rashid_minhas',
        date: new Date(Date.now() - 86400000 * 7).toISOString(),
        type: 'credit',
        amount: 2400,
        note: 'Monthly household kiryana on credit',
      },
      {
        id: 'tx_rm_2',
        customerId: 'cust_rashid_minhas',
        date: new Date(Date.now() - 86400000 * 2).toISOString(),
        type: 'payment',
        amount: 2400,
        note: 'Salary received - complete dues paid at shop',
      },
    ],
  },
];

export const SAMPLE_SHOP_SETTINGS: Partial<ShopSettings> = {
  shopName: 'Al-Madina General Store',
  shopNameUrdu: 'المدینہ جنرل سٹور',
  ownerName: 'Muhammad Kamran',
  phone: '0300-1234567',
  alternatePhone: '0321-7654321',
  address: 'Shop # 14, Commercial Market, Main Road',
  city: 'Lahore',
  businessType: 'General & Kiryana Store',
  currencySymbol: 'Rs.',
  footerNote: 'Thank you for shopping with us! Please visit again.',
  footerNoteUrdu: 'المدینہ سے خریداری کا شکریہ! دوبارہ تشریف لائیں۔',
};

/**
 * Generates an authentic sequence of sales spanning today + the last 6 previous days.
 * Ensures:
 * 1. TODAY'S SALES ≈ Rs. 14,340 across 6 bills spread over today's hours so far —
 *    the Calm Ring Home number, goal ring (Rs. 12,000 goal → full) and the
 *    Aaj-vs-Kal graph all show live data. Yesterday totals Rs. 13,710 (delta ≈ +5%).
 * 2. 7-Day sales trend chart has 6 strong historical bars with clear weekday peaks and distributions.
 * 3. Business Report shows substantial lifetime earnings (~Rs. 104,000) and 31 bills.
 * 4. Customers' Khata balances are preserved cleanly (3 unsettled, 3 settled).
 */
export function generateDemoSalesInputs(products: Product[]): CompleteSaleInput[] {
  const pShan = products.find((p) => p.id === 'prod_shan_masala') || products[0];
  const pOlpers = products.find((p) => p.id === 'prod_olpers_milk') || products[1];
  const pTea = products.find((p) => p.id === 'prod_tapal_tea') || products[2];
  const pOil = products.find((p) => p.id === 'prod_habib_oil') || products[3];
  const pPepsi = products.find((p) => p.id === 'prod_pepsi_15l') || products[4];
  const pLays = products.find((p) => p.id === 'prod_lays_masala') || products[5];
  const pRooh = products.find((p) => p.id === 'prod_rooh_afza') || products[6];
  const pKetchup = products.find((p) => p.id === 'prod_national_ketchup') || products[7];
  const pBread = products.find((p) => p.id === 'prod_dawn_bread') || products[8];
  const pLux = products.find((p) => p.id === 'prod_lux_soap') || products[9];
  const pSurf = products.find((p) => p.id === 'prod_surf_excel') || products[10];
  const pGhee = products.find((p) => p.id === 'prod_dalda_ghee') || products[11];
  const pRice = products.find((p) => p.id === 'prod_super_basmati') || products[15];
  const pDettol = products.find((p) => p.id === 'prod_dettol_liquid') || products[14];

  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const DAY = 86400000;
  const HOUR = 3600000;

  // Today's bills are placed at fractions of the time elapsed since the shop
  // opened (9:15 AM), so they always sit in the past and inside the Home
  // graph's hour window, whatever time the demo is loaded.
  const dayOpen = todayMidnight + HOUR * 9.25;
  const cappedNow = Math.min(now.getTime(), todayMidnight + HOUR * 21.75);
  const elapsed = Math.max(HOUR * 0.75, cappedNow - dayOpen);
  const at = (f: number) => Math.round(dayOpen + elapsed * f);

  return [
    // ── TODAY (6 Sales, Total Rs. 14,340 — fills the Rs. 12,000 goal ring) ──
    {
      items: [
        { product: pOlpers, quantity: 3, unitPrice: pOlpers.price, total: pOlpers.price * 3 },
        { product: pBread, quantity: 2, unitPrice: pBread.price, total: pBread.price * 2 },
      ],
      paymentMethod: 'cash',
      tenderedCash: 1500,
      customerName: 'Walk-in Customer',
      createdAt: at(0.02), // bohani — just after opening
    },
    {
      items: [
        { product: pTea, quantity: 1, unitPrice: pTea.price, total: pTea.price },
        { product: pShan, quantity: 2, unitPrice: pShan.price, total: pShan.price * 2 },
      ],
      paymentMethod: 'cash',
      tenderedCash: 2000,
      customerName: 'Zubair Ahmed',
      customerPhone: '0301-4455667',
      createdAt: at(0.22),
    },
    {
      items: [
        { product: pOil, quantity: 2, unitPrice: pOil.price, total: pOil.price * 2 },
        { product: pRice, quantity: 1, unitPrice: pRice.price, total: pRice.price },
      ],
      paymentMethod: 'cash',
      tenderedCash: 8000,
      customerName: 'Haji Abdul Rehman',
      createdAt: at(0.45), // the day's big basket — the graph's peak
    },
    {
      items: [
        { product: pSurf, quantity: 1, unitPrice: pSurf.price, total: pSurf.price },
        { product: pDettol, quantity: 1, unitPrice: pDettol.price, total: pDettol.price },
        { product: pLux, quantity: 2, unitPrice: pLux.price, total: pLux.price * 2 },
      ],
      paymentMethod: 'online',
      customerName: 'Mrs. Farhan',
      customerPhone: '0322-8899001',
      createdAt: at(0.62),
    },
    {
      items: [
        { product: pGhee, quantity: 2, unitPrice: pGhee.price, total: pGhee.price * 2 },
        { product: pKetchup, quantity: 1, unitPrice: pKetchup.price, total: pKetchup.price },
      ],
      paymentMethod: 'cash',
      tenderedCash: 1500,
      customerName: 'Rashid Minhas',
      customerPhone: '0334-1122334',
      createdAt: at(0.8),
    },
    {
      items: [
        { product: pPepsi, quantity: 2, unitPrice: pPepsi.price, total: pPepsi.price * 2 },
        { product: pLays, quantity: 3, unitPrice: pLays.price, total: pLays.price * 3 },
        { product: pRooh, quantity: 1, unitPrice: pRooh.price, total: pRooh.price },
      ],
      paymentMethod: 'cash',
      tenderedCash: 1100,
      customerName: 'Adnan Ali',
      createdAt: at(0.96), // most recent — the "Last bill" row
    },

    // ── YESTERDAY (DAY 1 AGO - 6 Sales, Total Rs. 13,710) ──
    {
      items: [
        { product: pOlpers, quantity: 2, unitPrice: pOlpers.price, total: pOlpers.price * 2 },
        { product: pBread, quantity: 1, unitPrice: pBread.price, total: pBread.price },
        { product: pTea, quantity: 1, unitPrice: pTea.price, total: pTea.price },
      ],
      paymentMethod: 'cash',
      tenderedCash: 2500,
      customerName: 'Zubair Ahmed',
      customerPhone: '0301-4455667',
      createdAt: todayMidnight - DAY * 1 + HOUR * 9.5, // 9:30 AM
    },
    {
      items: [
        { product: pShan, quantity: 2, unitPrice: pShan.price, total: pShan.price * 2 },
        { product: pLays, quantity: 2, unitPrice: pLays.price, total: pLays.price * 2 },
        { product: pPepsi, quantity: 1, unitPrice: pPepsi.price, total: pPepsi.price },
      ],
      paymentMethod: 'cash',
      tenderedCash: 700,
      customerName: 'Walk-in Customer',
      createdAt: todayMidnight - DAY * 1 + HOUR * 11.5, // 11:30 AM
    },
    {
      items: [
        { product: pOil, quantity: 2, unitPrice: pOil.price, total: pOil.price * 2 },
        { product: pRice, quantity: 1, unitPrice: pRice.price, total: pRice.price },
      ],
      paymentMethod: 'cash',
      tenderedCash: 7500,
      customerName: 'Haji Abdul Rehman',
      createdAt: todayMidnight - DAY * 1 + HOUR * 13.5, // 1:30 PM
    },
    {
      items: [
        { product: pSurf, quantity: 1, unitPrice: pSurf.price, total: pSurf.price },
        { product: pLux, quantity: 2, unitPrice: pLux.price, total: pLux.price * 2 },
      ],
      paymentMethod: 'online',
      discount: 20,
      discountType: 'fixed',
      customerName: 'Mrs. Farhan',
      customerPhone: '0322-8899001',
      createdAt: todayMidnight - DAY * 1 + HOUR * 15.5, // 3:30 PM
    },
    {
      items: [
        { product: pGhee, quantity: 2, unitPrice: pGhee.price, total: pGhee.price * 2 },
        { product: pKetchup, quantity: 1, unitPrice: pKetchup.price, total: pKetchup.price },
      ],
      paymentMethod: 'cash',
      tenderedCash: 1500,
      customerName: 'Rashid Minhas',
      customerPhone: '0334-1122334',
      createdAt: todayMidnight - DAY * 1 + HOUR * 17.5, // 5:30 PM
    },
    {
      items: [
        { product: pRooh, quantity: 1, unitPrice: pRooh.price, total: pRooh.price },
        { product: pPepsi, quantity: 2, unitPrice: pPepsi.price, total: pPepsi.price * 2 },
        { product: pLays, quantity: 3, unitPrice: pLays.price, total: pLays.price * 3 },
      ],
      paymentMethod: 'cash',
      tenderedCash: 1100,
      customerName: 'Adnan Ali',
      createdAt: todayMidnight - DAY * 1 + HOUR * 20, // 8:00 PM
    },

    // ── 2 DAYS AGO (4 Sales, Total ~Rs. 14,200) ──
    {
      items: [
        { product: pOil, quantity: 1, unitPrice: pOil.price, total: pOil.price },
        { product: pSurf, quantity: 2, unitPrice: pSurf.price, total: pSurf.price * 2 },
      ],
      paymentMethod: 'cash',
      tenderedCash: 4100,
      customerName: 'Tahir Shah',
      createdAt: todayMidnight - DAY * 2 + HOUR * 10,
    },
    {
      items: [
        { product: pRice, quantity: 2, unitPrice: pRice.price, total: pRice.price * 2 },
        { product: pGhee, quantity: 1, unitPrice: pGhee.price, total: pGhee.price },
      ],
      paymentMethod: 'online',
      customerName: 'Muhammad Ali (Tailor Shop)',
      createdAt: todayMidnight - DAY * 2 + HOUR * 12.5,
    },
    {
      items: [
        { product: pTea, quantity: 1, unitPrice: pTea.price, total: pTea.price },
        { product: pShan, quantity: 3, unitPrice: pShan.price, total: pShan.price * 3 },
      ],
      paymentMethod: 'cash',
      tenderedCash: 2000,
      customerName: 'Imran Ashraf',
      createdAt: todayMidnight - DAY * 2 + HOUR * 15,
    },
    {
      items: [
        { product: pPepsi, quantity: 3, unitPrice: pPepsi.price, total: pPepsi.price * 3 },
        { product: pLays, quantity: 4, unitPrice: pLays.price, total: pLays.price * 4 },
        { product: pOlpers, quantity: 2, unitPrice: pOlpers.price, total: pOlpers.price * 2 },
      ],
      paymentMethod: 'cash',
      tenderedCash: 1600,
      customerName: 'Snack Customer',
      createdAt: todayMidnight - DAY * 2 + HOUR * 18,
    },

    // ── 3 DAYS AGO (4 Sales, Total ~Rs. 13,800) ──
    {
      items: [
        { product: pOil, quantity: 1, unitPrice: pOil.price, total: pOil.price },
        { product: pGhee, quantity: 2, unitPrice: pGhee.price, total: pGhee.price * 2 },
        { product: pRooh, quantity: 1, unitPrice: pRooh.price, total: pRooh.price },
      ],
      paymentMethod: 'cash',
      tenderedCash: 4200,
      customerName: 'Naveed Akhtar',
      createdAt: todayMidnight - DAY * 3 + HOUR * 10.5,
    },
    {
      items: [
        { product: pOlpers, quantity: 4, unitPrice: pOlpers.price, total: pOlpers.price * 4 },
        { product: pBread, quantity: 2, unitPrice: pBread.price, total: pBread.price * 2 },
      ],
      paymentMethod: 'online',
      customerName: 'Dr. Shahzad',
      createdAt: todayMidnight - DAY * 3 + HOUR * 13,
    },
    {
      items: [
        { product: pRice, quantity: 1, unitPrice: pRice.price, total: pRice.price },
        { product: pTea, quantity: 1, unitPrice: pTea.price, total: pTea.price },
      ],
      paymentMethod: 'cash',
      tenderedCash: 3500,
      customerName: 'Shakeel Ahmed',
      createdAt: todayMidnight - DAY * 3 + HOUR * 16,
    },
    {
      items: [
        { product: pSurf, quantity: 1, unitPrice: pSurf.price, total: pSurf.price },
        { product: pLux, quantity: 2, unitPrice: pLux.price, total: pLux.price * 2 },
        { product: pShan, quantity: 2, unitPrice: pShan.price, total: pShan.price * 2 },
      ],
      paymentMethod: 'cash',
      tenderedCash: 1300,
      customerName: 'General Kiryana Walk-in',
      createdAt: todayMidnight - DAY * 3 + HOUR * 19,
    },

    // ── 4 DAYS AGO (3 Sales, Total ~Rs. 10,400) ──
    {
      items: [
        { product: pOil, quantity: 2, unitPrice: pOil.price, total: pOil.price * 2 },
        { product: pShan, quantity: 4, unitPrice: pShan.price, total: pShan.price * 4 },
      ],
      paymentMethod: 'cash',
      tenderedCash: 6000,
      customerName: 'Iqbal Masood',
      createdAt: todayMidnight - DAY * 4 + HOUR * 11,
    },
    {
      items: [
        { product: pSurf, quantity: 1, unitPrice: pSurf.price, total: pSurf.price },
        { product: pLux, quantity: 3, unitPrice: pLux.price, total: pLux.price * 3 },
      ],
      paymentMethod: 'cash',
      tenderedCash: 1200,
      customerName: 'Customer #41',
      createdAt: todayMidnight - DAY * 4 + HOUR * 14.5,
    },
    {
      items: [
        { product: pRice, quantity: 1, unitPrice: pRice.price, total: pRice.price },
        { product: pOlpers, quantity: 2, unitPrice: pOlpers.price, total: pOlpers.price * 2 },
        { product: pBread, quantity: 2, unitPrice: pBread.price, total: pBread.price * 2 },
      ],
      paymentMethod: 'online',
      customerName: 'Tariq Mahmood',
      createdAt: todayMidnight - DAY * 4 + HOUR * 17.5,
    },

    // ── 5 DAYS AGO (PEAK SALES DAY - 5 Sales, Total ~Rs. 22,600) ──
    {
      items: [
        { product: pRice, quantity: 3, unitPrice: pRice.price, total: pRice.price * 3 },
        { product: pOil, quantity: 2, unitPrice: pOil.price, total: pOil.price * 2 },
      ],
      paymentMethod: 'cash',
      tenderedCash: 11200,
      customerName: 'Choudhry Usman',
      customerPhone: '03335554433',
      createdAt: todayMidnight - DAY * 5 + HOUR * 9.5,
    },
    {
      items: [
        { product: pTea, quantity: 2, unitPrice: pTea.price, total: pTea.price * 2 },
        { product: pGhee, quantity: 2, unitPrice: pGhee.price, total: pGhee.price * 2 },
      ],
      paymentMethod: 'cash',
      tenderedCash: 4200,
      customerName: 'Waqas Bhatti',
      createdAt: todayMidnight - DAY * 5 + HOUR * 12,
    },
    {
      items: [
        { product: pOlpers, quantity: 4, unitPrice: pOlpers.price, total: pOlpers.price * 4 },
        { product: pPepsi, quantity: 4, unitPrice: pPepsi.price, total: pPepsi.price * 4 },
        { product: pLays, quantity: 6, unitPrice: pLays.price, total: pLays.price * 6 },
      ],
      paymentMethod: 'cash',
      tenderedCash: 2500,
      customerName: 'Catering Customer',
      createdAt: todayMidnight - DAY * 5 + HOUR * 14.5,
    },
    {
      items: [
        { product: pSurf, quantity: 2, unitPrice: pSurf.price, total: pSurf.price * 2 },
        { product: pLux, quantity: 4, unitPrice: pLux.price, total: pLux.price * 4 },
      ],
      paymentMethod: 'online',
      customerName: 'Mrs. Farhan',
      createdAt: todayMidnight - DAY * 5 + HOUR * 17,
    },
    {
      items: [
        { product: pRooh, quantity: 2, unitPrice: pRooh.price, total: pRooh.price * 2 },
        { product: pKetchup, quantity: 2, unitPrice: pKetchup.price, total: pKetchup.price * 2 },
      ],
      paymentMethod: 'cash',
      tenderedCash: 1500,
      customerName: 'Evening Grocery',
      createdAt: todayMidnight - DAY * 5 + HOUR * 19.5,
    },

    // ── 6 DAYS AGO (3 Sales, Total ~Rs. 9,900) ──
    {
      items: [
        { product: pRice, quantity: 1, unitPrice: pRice.price, total: pRice.price },
        { product: pGhee, quantity: 2, unitPrice: pGhee.price, total: pGhee.price * 2 },
        { product: pOlpers, quantity: 3, unitPrice: pOlpers.price, total: pOlpers.price * 3 },
      ],
      paymentMethod: 'cash',
      tenderedCash: 4000,
      customerName: 'Farhan Qureshi',
      createdAt: todayMidnight - DAY * 6 + HOUR * 11,
    },
    {
      items: [
        { product: pPepsi, quantity: 4, unitPrice: pPepsi.price, total: pPepsi.price * 4 },
        { product: pLays, quantity: 5, unitPrice: pLays.price, total: pLays.price * 5 },
      ],
      paymentMethod: 'cash',
      tenderedCash: 1300,
      customerName: 'Evening Party',
      createdAt: todayMidnight - DAY * 6 + HOUR * 14,
    },
    {
      items: [
        { product: pTea, quantity: 1, unitPrice: pTea.price, total: pTea.price },
        { product: pShan, quantity: 3, unitPrice: pShan.price, total: pShan.price * 3 },
        { product: pBread, quantity: 2, unitPrice: pBread.price, total: pBread.price * 2 },
      ],
      paymentMethod: 'cash',
      tenderedCash: 2400,
      customerName: 'Sunday Morning Kiryana',
      createdAt: todayMidnight - DAY * 6 + HOUR * 17.5,
    },
  ];
}

// ── DEMO ACTIVE POS BILL & PARKED BILLS FOR PLAY STORE SCREENSHOTS ──
export const SAMPLE_ACTIVE_CART: CartItem[] = [
  {
    product: SAMPLE_PRODUCTS[1], // Olper's Milk 1L (Rs. 290)
    productId: SAMPLE_PRODUCTS[1].id,
    name: SAMPLE_PRODUCTS[1].name,
    nameUrdu: SAMPLE_PRODUCTS[1].nameUrdu,
    quantity: 2,
    unitPrice: 290,
    costPrice: 255,
    total: 580,
  },
  {
    product: SAMPLE_PRODUCTS[2], // Tapal Danedar Tea 950g (Rs. 1550)
    productId: SAMPLE_PRODUCTS[2].id,
    name: SAMPLE_PRODUCTS[2].name,
    nameUrdu: SAMPLE_PRODUCTS[2].nameUrdu,
    quantity: 1,
    unitPrice: 1550,
    costPrice: 1380,
    total: 1550,
  },
  {
    product: SAMPLE_PRODUCTS[8], // Dawn Plain Bread Family Size (Rs. 210)
    productId: SAMPLE_PRODUCTS[8].id,
    name: SAMPLE_PRODUCTS[8].name,
    nameUrdu: SAMPLE_PRODUCTS[8].nameUrdu,
    quantity: 1,
    unitPrice: 210,
    costPrice: 180,
    total: 210,
  },
  {
    product: SAMPLE_PRODUCTS[5], // Lays French Cheese 60g (Rs. 100)
    productId: SAMPLE_PRODUCTS[5].id,
    name: SAMPLE_PRODUCTS[5].name,
    nameUrdu: SAMPLE_PRODUCTS[5].nameUrdu,
    quantity: 2,
    unitPrice: 100,
    costPrice: 82,
    total: 200,
  },
];

export const SAMPLE_HELD_CARTS: HeldCart[] = [
  {
    id: 'held_screenshot_demo_01',
    heldAt: Date.now() - 5 * 60 * 1000,
    customerName: 'Rashid Minhas',
    customerPhone: '0301-7654321',
    items: [
      {
        product: SAMPLE_PRODUCTS[0], // Shan Masala (Rs. 140)
        productId: SAMPLE_PRODUCTS[0].id,
        name: SAMPLE_PRODUCTS[0].name,
        nameUrdu: SAMPLE_PRODUCTS[0].nameUrdu,
        quantity: 3,
        unitPrice: 140,
        costPrice: 115,
        total: 420,
      },
      {
        product: SAMPLE_PRODUCTS[3], // Habib Cooking Oil 5L (Rs. 2650)
        productId: SAMPLE_PRODUCTS[3].id,
        name: SAMPLE_PRODUCTS[3].name,
        nameUrdu: SAMPLE_PRODUCTS[3].nameUrdu,
        quantity: 1,
        unitPrice: 2650,
        costPrice: 2400,
        total: 2650,
      },
    ],
    total: 3070,
    totalItemsCount: 4,
  },
];
