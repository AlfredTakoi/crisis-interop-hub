export interface ProvinceCentroid {
  code: string;
  name: string;
  lat: number;
  lon: number;
}

export const INDONESIA_PROVINCES: ProvinceCentroid[] = [
  { code: "1100", name: "ACEH", lat: 4.6951, lon: 96.7494 },
  { code: "1200", name: "SUMATERA UTARA", lat: 2.1154, lon: 99.5451 },
  { code: "1300", name: "SUMATERA BARAT", lat: -0.7399, lon: 100.8000 },
  { code: "1400", name: "RIAU", lat: 0.2933, lon: 101.7068 },
  { code: "1500", name: "JAMBI", lat: -1.4852, lon: 102.4381 },
  { code: "1600", name: "SUMATERA SELATAN", lat: -3.3194, lon: 103.9144 },
  { code: "1700", name: "BENGKULU", lat: -3.5778, lon: 102.3464 },
  { code: "1800", name: "LAMPUNG", lat: -4.5586, lon: 105.4068 },
  { code: "1900", name: "KEP. BANGKA BELITUNG", lat: -2.7411, lon: 106.4406 },
  { code: "2100", name: "KEP. RIAU", lat: 3.9457, lon: 108.1429 },
  { code: "3100", name: "DKI JAKARTA", lat: -6.2088, lon: 106.8456 },
  { code: "3200", name: "JAWA BARAT", lat: -6.9175, lon: 107.6191 },
  { code: "3300", name: "JAWA TENGAH", lat: -7.1510, lon: 110.1403 },
  { code: "3400", name: "DI YOGYAKARTA", lat: -7.7956, lon: 110.3695 },
  { code: "3500", name: "JAWA TIMUR", lat: -7.5361, lon: 112.2384 },
  { code: "3600", name: "BANTEN", lat: -6.4058, lon: 106.0640 },
  { code: "5100", name: "BALI", lat: -8.3405, lon: 115.0920 },
  { code: "5200", name: "NUSA TENGGARA BARAT", lat: -8.6529, lon: 117.3616 },
  { code: "5300", name: "NUSA TENGGARA TIMUR", lat: -8.6574, lon: 121.0794 },
  { code: "6100", name: "KALIMANTAN BARAT", lat: -0.2788, lon: 111.4753 },
  { code: "6200", name: "KALIMANTAN TENGAH", lat: -1.6815, lon: 113.3824 },
  { code: "6300", name: "KALIMANTAN SELATAN", lat: -3.0926, lon: 115.2838 },
  { code: "6400", name: "KALIMANTAN TIMUR", lat: 0.5387, lon: 116.4194 },
  { code: "6500", name: "KALIMANTAN UTARA", lat: 3.0731, lon: 116.0414 },
  { code: "7100", name: "SULAWESI UTARA", lat: 0.6247, lon: 123.9750 },
  { code: "7200", name: "SULAWESI TENGAH", lat: -1.4300, lon: 121.4456 },
  { code: "7300", name: "SULAWESI SELATAN", lat: -3.6688, lon: 119.9741 },
  { code: "7400", name: "SULAWESI TENGGARA", lat: -4.1449, lon: 122.1746 },
  { code: "7500", name: "GORONTALO", lat: 0.6999, lon: 122.4467 },
  { code: "7600", name: "SULAWESI BARAT", lat: -2.8441, lon: 119.2321 },
  { code: "8100", name: "MALUKU", lat: -3.2385, lon: 130.1453 },
  { code: "8200", name: "MALUKU UTARA", lat: 1.5709, lon: 127.8088 },
  { code: "9100", name: "PAPUA BARAT", lat: -1.3361, lon: 133.1747 },
  { code: "9200", name: "PAPUA BARAT DAYA", lat: -0.9244, lon: 131.2981 },
  { code: "9400", name: "PAPUA", lat: -2.5337, lon: 140.7181 },
  { code: "9500", name: "PAPUA SELATAN", lat: -8.4932, lon: 140.4018 },
  { code: "9600", name: "PAPUA TENGAH", lat: -3.3674, lon: 135.4964 },
  { code: "9700", name: "PAPUA PEGUNUNGAN", lat: -4.0933, lon: 138.9481 },
];

export function findProvinceCoords(codeOrName: string): ProvinceCentroid | undefined {
  const clean = (codeOrName || "").trim().toUpperCase();
  return INDONESIA_PROVINCES.find(
    (p) => p.code === clean || p.name === clean || p.name.includes(clean) || clean.includes(p.name)
  );
}
