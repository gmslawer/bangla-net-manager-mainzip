// ডেমো ডাটা — ISP ব্যবস্থাপনা
export const toBn = (n: number | string) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[+d]);
export const bdt = (n: number) => `৳ ${toBn(n.toLocaleString("en-US"))}`;

export const zones = ["মিরপুর", "ধানমন্ডি", "উত্তরা", "মোহাম্মদপুর", "বনানী", "গুলশান", "যাত্রাবাড়ী"];

export type Pkg = { id: string; name: string; down: number; up: number; price: number; setup: number; popular?: boolean; color: string };
export const packages: Pkg[] = [
  { id: "P-101", name: "স্টার্টার ৫", down: 5, up: 5, price: 400, setup: 1500, color: "from-sky-400 to-blue-600" },
  { id: "P-102", name: "হোম ১০", down: 10, up: 10, price: 600, setup: 1500, popular: true, color: "from-fuchsia-500 to-purple-600" },
  { id: "P-103", name: "ফ্যামিলি ২০", down: 20, up: 20, price: 900, setup: 1800, color: "from-emerald-400 to-teal-600" },
  { id: "P-104", name: "প্রো ৫০", down: 50, up: 50, price: 1500, setup: 2000, color: "from-orange-400 to-rose-600" },
  { id: "P-105", name: "বিজনেস ১০০", down: 100, up: 100, price: 3000, setup: 3000, color: "from-indigo-500 to-violet-700" },
];

export type Customer = {
  id: string; name: string; mobile: string; zone: string; pkg: string;
  bill: number; status: "active" | "pending" | "suspended" | "expired";
  expiry: string; ip: string; pppoe: string; onuSerial: string;
  // Personal
  profilePic?: string;
  occupation?: string;
  remarks?: string;
  nidNo?: string;
  nidPic?: string;
  regFormNo?: string;
  regFormPic?: string;
  gender?: "male" | "female" | "other" | "";
  dob?: string;
  fatherName?: string;
  motherName?: string;
  // Contact
  mapLat?: string;
  mapLng?: string;
  facebookUrl?: string;
  linkedinUrl?: string;
  phone2?: string;
  email?: string;
  twitterUrl?: string;
  district?: string;
  upazila?: string;
  roadNo?: string;
  houseNo?: string;
  presentAddress?: string;
  permanentAddress?: string;
  // Network & Product
  server?: string;
  subZone?: string;
  cableMeter?: number;
  device?: string;
  protocolType?: string;
  box?: string;
  fiberCode?: string;
  deviceMac?: string;
  zonePlus?: string;
  connectionType?: string;
  numberOfCore?: number;
  vendor?: string;
  coreColor?: string;
  purchaseDate?: string;
  // Service
  profile?: string;
  username?: string;
  remoteAddress?: string;
  password?: string;
  joiningDate?: string;
  billingStartMonth?: string;
  expireDate?: string;
  referenceBy?: string;
  isVip?: boolean;
  connectedBy?: string;
  assignTo?: string;
  affiliator?: string;
  clientType?: string;
  billingStatus?: string;
  sendSmsToEmployee?: boolean;
  sendGreetingsSms?: boolean;
};
const names = ["আব্দুর রহিম", "মোঃ করিম উদ্দিন", "সাব্বির আহমেদ", "নাফিসা ইসলাম", "রিয়াদ হাসান", "ফারজানা আক্তার", "তানভীর হোসেন", "শাহরিয়ার কবির", "মাহমুদা খাতুন", "ইমরান চৌধুরী", "জাহিদুল ইসলাম", "সুমাইয়া আক্তার"];
export const customers: Customer[] = Array.from({ length: 24 }).map((_, i) => {
  const s = (["active","active","active","pending","suspended","expired"] as const)[i % 6];
  const p = packages[i % packages.length];
  return {
    id: `MS-${1000 + i}`,
    name: names[i % names.length],
    mobile: `০১${7 + (i%3)}${String(10000000 + i * 13).slice(0,8)}`.slice(0,11),
    zone: zones[i % zones.length],
    pkg: p.name,
    bill: p.price,
    status: s,
    expiry: `${5 + (i%25)}/১২/২০২৬`,
    ip: `১০.১০.${i+1}.${20 + i}`,
    pppoe: `user${1000+i}`,
    onuSerial: `VSOL${(10000 + i*7).toString(16).toUpperCase()}`,
  };
});

export const collectionsChart = [
  { m: "জানু", c: 120000, e: 65000 },
  { m: "ফেব্রু", c: 135000, e: 70000 },
  { m: "মার্চ", c: 148000, e: 72000 },
  { m: "এপ্রিল", c: 142000, e: 80000 },
  { m: "মে", c: 165000, e: 78000 },
  { m: "জুন", c: 172000, e: 82000 },
  { m: "জুলাই", c: 188000, e: 84000 },
  { m: "আগস্ট", c: 195000, e: 88000 },
];

export const bandwidthChart = Array.from({ length: 24 }).map((_, i) => ({
  t: `${toBn(i)}:০০`,
  down: Math.round(200 + Math.sin(i / 3) * 80 + Math.random() * 40),
  up: Math.round(80 + Math.cos(i / 4) * 30 + Math.random() * 20),
}));

export const zoneChart = zones.map((z) => ({
  zone: z,
  count: customers.filter((c) => c.zone === z).length || Math.ceil(Math.random() * 30) + 10,
}));

export type Bill = { id: string; cid: string; name: string; amount: number; status: "paid" | "due" | "partial"; date: string; };
export const bills: Bill[] = customers.slice(0, 14).map((c, i) => ({
  id: `INV-${5000 + i}`,
  cid: c.id, name: c.name, amount: c.bill,
  status: (["paid","due","paid","partial","paid","due"] as const)[i % 6],
  date: `${1 + (i%28)}/১২/২০২৬`,
}));

export const routers = [
  { id: "MK-01", name: "Core-Mirpur", ip: "192.168.88.1", model: "CCR2004", status: "online", users: 412, cpu: 38, ram: 52, uptime: "৪২ দিন" },
  { id: "MK-02", name: "Edge-Dhanmondi", ip: "192.168.89.1", model: "CCR1036", status: "online", users: 318, cpu: 51, ram: 64, uptime: "২৯ দিন" },
  { id: "MK-03", name: "Edge-Uttara", ip: "192.168.90.1", model: "RB5009", status: "offline", users: 0, cpu: 0, ram: 0, uptime: "—" },
  { id: "MK-04", name: "Hotspot-Gulshan", ip: "192.168.91.1", model: "hAP ac²", status: "online", users: 87, cpu: 22, ram: 41, uptime: "১১ দিন" },
];

export const olts = [
  { id: "OLT-01", name: "VSOL-Mirpur", ip: "10.10.10.1", brand: "VSOL", ports: 8, onu: 240, online: 228, status: "online" },
  { id: "OLT-02", name: "HSGQ-Dhanmondi", ip: "10.10.20.1", brand: "HSGQ", ports: 8, onu: 196, online: 190, status: "online" },
  { id: "OLT-03", name: "BDCOM-Uttara", ip: "10.10.30.1", brand: "BDCOM", ports: 16, onu: 412, online: 388, status: "online" },
  { id: "OLT-04", name: "Huawei-Banani", ip: "10.10.40.1", brand: "Huawei", ports: 16, onu: 318, online: 0, status: "offline" },
];

export const tickets = [
  { id: "T-2201", cid: "MS-1004", name: "নাফিসা ইসলাম", cat: "ইন্টারনেট নেই", status: "pending", time: "১৫ মিনিট" },
  { id: "T-2202", cid: "MS-1009", name: "ইমরান চৌধুরী", cat: "স্লো স্পিড", status: "in-progress", time: "১ ঘণ্টা" },
  { id: "T-2203", cid: "MS-1012", name: "মোঃ করিম উদ্দিন", cat: "পেমেন্ট সমস্যা", status: "solved", time: "৩ ঘণ্টা" },
  { id: "T-2204", cid: "MS-1015", name: "সুমাইয়া আক্তার", cat: "ONU সমস্যা", status: "pending", time: "৪ ঘণ্টা" },
];

export const stats = {
  totalCustomers: 1248,
  active: 1120,
  pending: 42,
  suspended: 56,
  expired: 30,
  online: 982,
  offline: 138,
  todayCollection: 84500,
  monthCollection: 1965000,
  due: 312000,
  profit: 642000,
  onuActive: 1006,
  onuOffline: 142,
  mikrotikOnline: 3,
  mikrotikTotal: 4,
};
