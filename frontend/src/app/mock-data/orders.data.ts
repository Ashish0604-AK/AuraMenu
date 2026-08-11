export interface OrderItem {
  name: string;
  qty: number;
  note?: string;
}

export interface Order {
  id: string;
  tableNumber: number;
  items: OrderItem[];
  status: 'pending' | 'preparing' | 'done';
  placedAt: Date;
  specialRequest?: string;
}

export const MOCK_ORDERS: Order[] = [
  {
    id: 'ord-001',
    tableNumber: 4,
    items: [
      { name: 'Truffle Fries', qty: 2 },
      { name: 'Grilled Sea Bass', qty: 1, note: 'No lemon please' },
      { name: 'Sparkling Water', qty: 2 },
    ],
    status: 'pending',
    placedAt: new Date(Date.now() - 3 * 60 * 1000), // 3 min ago
    specialRequest: 'Allergy: No nuts'
  },
  {
    id: 'ord-002',
    tableNumber: 7,
    items: [
      { name: 'Caesar Salad', qty: 1 },
      { name: 'Beef Tenderloin', qty: 2, note: 'Medium rare' },
    ],
    status: 'preparing',
    placedAt: new Date(Date.now() - 12 * 60 * 1000), // 12 min ago
  },
  {
    id: 'ord-003',
    tableNumber: 2,
    items: [
      { name: 'Mushroom Risotto', qty: 1 },
      { name: 'Tiramisu', qty: 2 },
      { name: 'Espresso', qty: 2 },
    ],
    status: 'preparing',
    placedAt: new Date(Date.now() - 18 * 60 * 1000), // 18 min ago
  },
  {
    id: 'ord-004',
    tableNumber: 11,
    items: [
      { name: 'Soup of the Day', qty: 3 },
      { name: 'Garlic Bread', qty: 2 },
    ],
    status: 'done',
    placedAt: new Date(Date.now() - 35 * 60 * 1000), // 35 min ago
  },
];

export const MOCK_RESTAURANTS_ADMIN = [
  {
    id: 'r1',
    name: 'Le Jardin de Provence',
    owner: 'Antoine Laurent',
    plan: 'Pro',
    totalScans: 1284,
    totalItems: 38,
    status: 'active',
    joinedDate: '2024-11-03',
    location: 'Paris, France'
  },
  {
    id: 'r2',
    name: 'SpicyHunt Gastrobar',
    owner: 'Priya Malhotra',
    plan: 'Starter',
    totalScans: 762,
    totalItems: 24,
    status: 'active',
    joinedDate: '2025-01-15',
    location: 'Mumbai, India'
  },
  {
    id: 'r3',
    name: 'The Olive Branch',
    owner: 'Marco Rossi',
    plan: 'Pro',
    totalScans: 2103,
    totalItems: 56,
    status: 'active',
    joinedDate: '2024-09-20',
    location: 'Rome, Italy'
  },
  {
    id: 'r4',
    name: 'Sakura Ramen House',
    owner: 'Yuki Tanaka',
    plan: 'Starter',
    totalScans: 421,
    totalItems: 18,
    status: 'inactive',
    joinedDate: '2025-03-08',
    location: 'Tokyo, Japan'
  },
  {
    id: 'r5',
    name: 'Burger Republic',
    owner: 'James O\'Brien',
    plan: 'Pro',
    totalScans: 3560,
    totalItems: 42,
    status: 'active',
    joinedDate: '2024-07-12',
    location: 'Dublin, Ireland'
  },
];
