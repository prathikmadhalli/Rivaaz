import { useEffect, useState } from "react";
import { Check, MapPin, Plane, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { formatINR } from "@/lib/pricing";

export interface PincodeZoneInfo {
  region: string;
  days: number;
  transitTier: string;
  airExpress: boolean;
}

export function resolvePincodeRegion(pin: string): PincodeZoneInfo {
  if (pin.startsWith("744")) {
    return {
      region: "Andaman & Nicobar Islands",
      days: 8,
      transitTier: "Island Insured Maritime/Air Cargo",
      airExpress: false,
    };
  }

  const p2 = pin.slice(0, 2);
  const p2Num = parseInt(p2, 10);

  if (p2 === "11") {
    return {
      region: "New Delhi NCR",
      days: 2,
      transitTier: "Direct Metro Priority Air",
      airExpress: true,
    };
  }
  if (p2 === "12" || p2 === "13") {
    return {
      region: "Haryana (Gurugram & Faridabad)",
      days: 2,
      transitTier: "NCR Express Corridor",
      airExpress: true,
    };
  }
  if (p2Num >= 14 && p2Num <= 16) {
    return {
      region: "Punjab & Chandigarh",
      days: 3,
      transitTier: "North Regional Air Express",
      airExpress: true,
    };
  }
  if (p2 === "17") {
    return {
      region: "Himachal Pradesh",
      days: 4,
      transitTier: "Himalayan Hill Corridor",
      airExpress: false,
    };
  }
  if (p2 === "18" || p2 === "19") {
    return {
      region: "Jammu & Kashmir / Ladakh",
      days: 6,
      transitTier: "Special Mountain Transit Route",
      airExpress: true,
    };
  }
  if (p2Num >= 20 && p2Num <= 28) {
    return {
      region: "Uttar Pradesh & Uttarakhand",
      days: 3,
      transitTier: "Heritage Weaver Corridor",
      airExpress: true,
    };
  }
  if (p2Num >= 30 && p2Num <= 34) {
    return {
      region: "Rajasthan (Jaipur / Jodhpur)",
      days: 3,
      transitTier: "Western Regional Express",
      airExpress: true,
    };
  }
  if (p2Num >= 36 && p2Num <= 39) {
    return {
      region: "Gujarat (Ahmedabad / Surat)",
      days: 3,
      transitTier: "Western Express Corridor",
      airExpress: true,
    };
  }
  if (p2 === "40") {
    return {
      region: "Mumbai Metropolitan (MMR)",
      days: 2,
      transitTier: "Direct Metro Priority Air",
      airExpress: true,
    };
  }
  if (p2 === "41") {
    return {
      region: "Pune & Western Maharashtra",
      days: 3,
      transitTier: "Direct Regional Express",
      airExpress: true,
    };
  }
  if (p2Num >= 42 && p2Num <= 44) {
    return {
      region: "Maharashtra & Goa",
      days: 4,
      transitTier: "Western Regional Insured Cargo",
      airExpress: true,
    };
  }
  if (p2Num >= 45 && p2Num <= 49) {
    return {
      region: "Madhya Pradesh & Chhattisgarh",
      days: 4,
      transitTier: "Central Hub Transit",
      airExpress: false,
    };
  }
  if (p2 === "50") {
    return {
      region: "Hyderabad Urban",
      days: 2,
      transitTier: "Direct Metro Priority Air",
      airExpress: true,
    };
  }
  if (p2Num >= 51 && p2Num <= 53) {
    return {
      region: "Andhra Pradesh & Telangana",
      days: 3,
      transitTier: "Deccan Regional Express",
      airExpress: true,
    };
  }
  if (p2 === "56") {
    return {
      region: "Bengaluru Urban",
      days: 2,
      transitTier: "Direct Metro Priority Air",
      airExpress: true,
    };
  }
  if (p2Num >= 57 && p2Num <= 59) {
    return {
      region: "Karnataka Regional (Mysuru / Mangaluru)",
      days: 3,
      transitTier: "Southern Regional Transit",
      airExpress: true,
    };
  }
  if (p2 === "60") {
    return {
      region: "Chennai Urban",
      days: 2,
      transitTier: "Direct Metro Priority Air",
      airExpress: true,
    };
  }
  if (p2Num >= 61 && p2Num <= 64) {
    return {
      region: "Tamil Nadu & Puducherry",
      days: 3,
      transitTier: "Southern Express Corridor",
      airExpress: true,
    };
  }
  if (p2Num >= 67 && p2Num <= 69) {
    return {
      region: "Kerala (Kochi / Trivandrum)",
      days: 3,
      transitTier: "Southern Coastal Express",
      airExpress: true,
    };
  }
  if (p2 === "70") {
    return {
      region: "Kolkata Urban",
      days: 2,
      transitTier: "Direct Metro Priority Air",
      airExpress: true,
    };
  }
  if (p2Num >= 71 && p2Num <= 74) {
    return {
      region: "West Bengal & Sikkim",
      days: 4,
      transitTier: "Eastern Regional Transit",
      airExpress: false,
    };
  }
  if (p2Num >= 75 && p2Num <= 77) {
    return {
      region: "Odisha (Bhubaneswar / Cuttack)",
      days: 4,
      transitTier: "Eastern Coastal Corridor",
      airExpress: false,
    };
  }
  if (p2 === "78") {
    return {
      region: "Assam & Guwahati Gateway",
      days: 5,
      transitTier: "Northeast Air Cargo",
      airExpress: true,
    };
  }
  if (p2 === "79") {
    return {
      region: "Northeast (Meghalaya, Manipur, Mizoram)",
      days: 7,
      transitTier: "Special Northeast Mountain Corridor",
      airExpress: true,
    };
  }
  if (p2Num >= 80 && p2Num <= 85) {
    return {
      region: "Bihar & Jharkhand (Patna / Ranchi)",
      days: 4,
      transitTier: "East-Central Insured Cargo",
      airExpress: false,
    };
  }

  return {
    region: "All-India Insured Delivery",
    days: 5,
    transitTier: "Standard Insured Express",
    airExpress: true,
  };
}

interface PincodeEstimatorProps {
  codAvailable?: boolean;
  priceInr?: number;
  codLimit?: number;
}

export function PincodeEstimator({
  codAvailable = true,
  priceInr = 0,
  codLimit = 50000,
}: PincodeEstimatorProps) {
  const [pincode, setPincode] = useState("");
  const [error, setError] = useState("");
  const [estimate, setEstimate] = useState<{
    dateStr: string;
    region: string;
    transitTier: string;
    airExpress: boolean;
    days: number;
  } | null>(null);

  // Load remembered pincode from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("rivaaz_pincode");
      if (saved && /^[1-9][0-9]{5}$/.test(saved)) {
        setPincode(saved);
        calculateEstimate(saved);
      }
    } catch {
      // Ignore localStorage restrictions
    }
  }, []);

  function calculateEstimate(pin: string) {
    const zone = resolvePincodeRegion(pin);

    // Business days calculation (skipping Sundays)
    const daysToAdd = zone.days;
    const now = new Date();
    let added = 0;
    const estDate = new Date(now);

    while (added < daysToAdd) {
      estDate.setDate(estDate.getDate() + 1);
      if (estDate.getDay() !== 0) {
        // Skip Sunday
        added++;
      }
    }

    const options: Intl.DateTimeFormatOptions = {
      weekday: "short",
      month: "short",
      day: "numeric",
    };
    const dateFormatted = estDate.toLocaleDateString("en-IN", options);

    setEstimate({
      dateStr: dateFormatted,
      region: zone.region,
      transitTier: zone.transitTier,
      airExpress: zone.airExpress,
      days: daysToAdd,
    });
    setError("");

    try {
      localStorage.setItem("rivaaz_pincode", pin);
    } catch {
      // Ignore
    }
  }

  function handleCheck(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const clean = pincode.trim();
    if (!/^[1-9][0-9]{5}$/.test(clean)) {
      setError("Please enter a valid 6-digit Indian PIN code");
      setEstimate(null);
      return;
    }
    calculateEstimate(clean);
  }

  const codEligible = codAvailable && priceInr <= codLimit;

  return (
    <div className="border border-champagne/20 bg-champagne/5 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-champagne">
          <Truck className="h-4 w-4 text-amber" strokeWidth={1.5} />
          <span className="font-sans text-xs uppercase tracking-widest text-champagne/90">
            Delivery &amp; Atelier Dispatch
          </span>
        </div>
        {estimate && (
          <button
            type="button"
            onClick={() => {
              setEstimate(null);
              setError("");
            }}
            className="text-[11px] text-amber hover:underline"
          >
            Change PIN
          </button>
        )}
      </div>

      {!estimate ? (
        <form method="post" onSubmit={handleCheck} className="mt-3 flex gap-2">
          <div className="relative flex-1">
            <MapPin className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-champagne/75" />
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pincode}
              onChange={(e) => {
                setPincode(e.target.value.replace(/\D/g, ""));
                setError("");
              }}
              aria-label="6-digit delivery PIN code"
              placeholder="6-digit PIN (e.g. 560001)"
              className="min-h-11 w-full border border-champagne/30 bg-espresso/60 py-2 pl-9 pr-3 text-xs tracking-wider text-champagne placeholder:text-champagne/70 focus:border-amber focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="min-h-11 border border-amber/60 bg-espresso-deep/80 px-4 py-2 font-sans text-xs uppercase tracking-wider text-amber transition-colors hover:bg-amber hover:text-espresso-deep"
          >
            Check
          </button>
        </form>
      ) : (
        <div className="mt-3 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber/20 text-amber">
              <Check className="h-2.5 w-2.5" />
            </div>
            <div>
              <p className="text-xs text-champagne/90 leading-tight">
                Delivered by <span className="font-medium text-ivory">{estimate.dateStr}</span> (by
                7:00 PM)
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-champagne/85">
                <span className="font-medium text-amber">{estimate.region}</span>
                <span className="text-champagne/80">•</span>
                <span className="inline-flex items-center gap-1">
                  {estimate.airExpress && <Plane className="h-2.5 w-2.5 text-amber" />}
                  {estimate.transitTier}
                </span>
              </p>
              <p className="mt-1 text-xs text-amber">
                Dispatches within 24–48 hours in tamper-evident sealed luxury packaging
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-champagne/15 pt-2.5 text-xs text-champagne/80">
            <span className="flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-amber/80" /> Complimentary Handloom Transit
              Insurance
            </span>
            <span className="flex items-center gap-1">
              <ShieldCheck className="h-3 w-3 text-amber/80" />
              {codEligible
                ? "Cash on Delivery Eligible"
                : `Prepaid only (Exceeds COD limit of ${formatINR(codLimit)})`}
            </span>
          </div>
        </div>
      )}

      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </div>
  );
}
