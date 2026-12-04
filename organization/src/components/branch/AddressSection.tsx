import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin, Search } from "lucide-react";
import { useState, useMemo, useEffect } from "react";
import { INDIAN_STATES, DISTRICTS_BY_STATE, canonicalState } from "@/data/indianStates";
import { blocksFor, citiesFor } from "@/data/indianCities";
import { SelectWithCustom } from "@/components/ui/select-with-custom";
import { lookupPincode, geocode, uniqueSorted, type PostalPlace } from "@/lib/postal";
import { placeLabel, searchPlaces, type PlaceMatch } from "@/lib/placeSearch";

/** Values to start from, e.g. a franchise lead being converted; read once, on mount. */
export interface AddressInitial {
  address?: string;
  state?: string;
  district?: string;
  city?: string;
  pincode?: string;
}

export function AddressSection({
  initial,
  onPlaceChange,
}: { initial?: AddressInitial; onPlaceChange?: (place: { state: string; district: string; city: string }) => void } = {}) {
  // Select values are the plain names, so they round-trip into the lookup
  // tables unchanged. Slugging broke on names containing "and"
  // ("Jammu and Kashmir" -> "Jammu And Kashmir", which matches no key).
  const initialState = initial?.state ? canonicalState(initial.state) : "";
  // The lead's district in the table's own spelling, so the Select shows it; one the table lacks joins it as extra.
  const initialDistrict = initial?.district
    ? (DISTRICTS_BY_STATE[initialState] || []).find((d) => d.toLowerCase() === initial.district!.trim().toLowerCase()) ?? initial.district.trim()
    : "";
  const [stateKey, setStateKey] = useState(INDIAN_STATES.includes(initialState) ? initialState : "");
  const [districtKey, setDistrictKey] = useState(initialDistrict);

  // A district the PIN lookup reported that the bundled table does not carry
  // (renamed or newly carved-out districts). India Post is authoritative for
  // the address being entered, so it joins the options rather than being lost.
  const [extraDistrict, setExtraDistrict] = useState(initialDistrict);

  const availableDistricts = useMemo(() => {
    const base = stateKey ? DISTRICTS_BY_STATE[stateKey] || [] : [];
    if (!extraDistrict || base.some((d) => d.toLowerCase() === extraDistrict.toLowerCase())) {
      return base;
    }
    return [...base, extraDistrict].sort((a, b) => a.localeCompare(b));
  }, [stateKey, extraDistrict]);

  const [blockQuery, setBlockQuery] = useState("");
  const [cityQuery, setCityQuery] = useState(initial?.city ?? "");
  const [pincode, setPincode] = useState((initial?.pincode ?? "").replace(/\D/g, "").slice(0, 6));
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [postal, setPostal] = useState<PostalPlace[]>([]);
  const [pinStatus, setPinStatus] = useState<"idle" | "loading" | "found" | "missing">("idle");

  // The parent (Create Branch) makes the centre's code from the state and city.
  useEffect(() => {
    onPlaceChange?.({ state: stateKey, district: districtKey, city: cityQuery });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateKey, districtKey, cityQuery]);

  // One box that finds a town, block or district and fills the fields below.
  const [findQuery, setFindQuery] = useState("");
  const [findOpen, setFindOpen] = useState(false);
  const [findActive, setFindActive] = useState(0);
  const matches = useMemo(() => searchPlaces(findQuery), [findQuery]);
  const pickPlace = (place: PlaceMatch) => {
    if (INDIAN_STATES.includes(place.state)) setStateKey(place.state);
    const known = (DISTRICTS_BY_STATE[place.state] || []).find((d) => d.toLowerCase() === place.district.toLowerCase());
    if (!known) setExtraDistrict(place.district);
    setDistrictKey(known ?? place.district);
    setBlockQuery(place.block);
    // A block is usually also the town's name; a district alone leaves the city to pick.
    setCityQuery(place.city || place.block);
    setFindQuery(place.city || place.block || place.district);
    setFindOpen(false);
  };

  // A PIN code resolves the whole tail of the address, so prefer its data and
  // fall back to the bundled table when the lookup found nothing.
  const places = useMemo(() => {
    if (postal.length > 0) {
      return {
        blocks: uniqueSorted(postal.map((p) => p.block)),
        cities: uniqueSorted(postal.map((p) => p.name)),
      };
    }
    return { blocks: blocksFor(districtKey, stateKey), cities: citiesFor(districtKey) };
  }, [postal, districtKey, stateKey]);

  // Debounced: fill state / district / block / city / coordinates from the PIN.
  useEffect(() => {
    if (!/^\d{6}$/.test(pincode)) {
      setPostal([]);
      setPinStatus("idle");
      return;
    }
    let cancelled = false;
    setPinStatus("loading");
    const timer = setTimeout(async () => {
      const rows = await lookupPincode(pincode);
      if (cancelled) return;
      setPostal(rows);
      setPinStatus(rows.length > 0 ? "found" : "missing");
      if (rows.length === 0) return;

      const [first] = rows;
      const state = canonicalState(first.state);
      if (INDIAN_STATES.includes(state)) setStateKey(state);
      const reported = first.district.trim();
      const district = (DISTRICTS_BY_STATE[state] || []).find(
        (d) => d.toLowerCase() === reported.toLowerCase()
      );
      if (district) {
        setDistrictKey(district);
      } else if (reported) {
        setExtraDistrict(reported);
        setDistrictKey(reported);
      }

      const blocks = uniqueSorted(rows.map((r) => r.block));
      if (blocks.length === 1) setBlockQuery(blocks[0]);
      if (rows.length === 1) setCityQuery(rows[0].name);

      const point = await geocode(
        `${first.pincode}, ${first.district}, ${first.state}, India`
      );
      if (!cancelled && point) {
        setLatitude(point.lat);
        setLongitude(point.lon);
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pincode]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MapPin className="h-5 w-5" />
          Address Details
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="address">Street Address *</Label>
          <Textarea id="address" name="address" placeholder="Enter full address" rows={2} defaultValue={initial?.address} />
        </div>
        {/* The written address and the pin on a map are not the same thing: a
            lane with no name is found by the link and by nothing else. Paste
            what "Share" gives you in Google Maps. */}
        <div className="space-y-2">
          <Label htmlFor="mapLink">Map link</Label>
          <Input
            id="mapLink"
            name="mapLink"
            type="url"
            inputMode="url"
            placeholder="https://maps.app.goo.gl/… or https://maps.google.com/…"
          />
          <p className="text-xs text-muted-foreground">
            Optional. Open the branch in Google Maps, tap Share, and paste the link here.
          </p>
        </div>
        <div className="relative space-y-2">
          <Label htmlFor="placeFind">Find city / district</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="placeFind"
              role="combobox"
              aria-expanded={findOpen && matches.length > 0}
              aria-controls="placeFind-list"
              autoComplete="off"
              className="pl-9"
              placeholder="Type the town or district, e.g. Arrah"
              value={findQuery}
              onChange={(e) => {
                setFindQuery(e.target.value);
                setFindActive(0);
                setFindOpen(true);
              }}
              onFocus={() => setFindOpen(true)}
              onBlur={() => setTimeout(() => setFindOpen(false), 150)}
              onKeyDown={(e) => {
                if (!matches.length) return;
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setFindActive((i) => Math.min(i + 1, matches.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setFindActive((i) => Math.max(i - 1, 0));
                } else if (e.key === "Enter") {
                  // Enter picks, rather than submitting the whole branch form.
                  e.preventDefault();
                  pickPlace(matches[findActive] ?? matches[0]);
                }
              }}
            />
          </div>
          {findOpen && matches.length > 0 && (
            <ul
              id="placeFind-list"
              role="listbox"
              className="absolute z-50 mt-1 max-h-64 w-full overflow-auto rounded-md border bg-popover p-1 text-sm shadow-md"
            >
              {matches.map((place, i) => (
                <li
                  key={`${place.kind}-${place.name}-${place.district}-${place.state}`}
                  role="option"
                  aria-selected={i === findActive}
                  className={`cursor-pointer rounded px-2 py-1.5 ${i === findActive ? "bg-accent text-accent-foreground" : "hover:bg-accent"}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pickPlace(place);
                  }}
                >
                  {placeLabel(place)}
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">
            Picks the state, district and city for you. Or choose them below, or enter the PIN code.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="state">State *</Label>
            <Select
              name="state"
              value={stateKey}
              onValueChange={(val) => {
                setStateKey(val);
                setDistrictKey("");
                setExtraDistrict("");
                setBlockQuery("");
                setCityQuery("");
              }}
            >
              <SelectTrigger id="state">
                <SelectValue placeholder="Select state" />
              </SelectTrigger>
              <SelectContent searchable searchPlaceholder="Search state…">
                {INDIAN_STATES.map((state) => (
                  <SelectItem key={state} value={state}>
                    {state}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="district">District *</Label>
            <Select
              name="district"
              value={districtKey}
              disabled={!stateKey || availableDistricts.length === 0}
              onValueChange={(val) => {
                setDistrictKey(val);
                setBlockQuery("");
                setCityQuery("");
              }}
            >
              <SelectTrigger id="district">
                <SelectValue
                  placeholder={stateKey ? "Select district" : "Select state first"}
                />
              </SelectTrigger>
              <SelectContent searchable searchPlaceholder="Search district…">
                {availableDistricts.map((district) => (
                  <SelectItem key={district} value={district}>
                    {district}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        {/* Block and city: dropdowns once a district is picked, with "Other"
            for a place the lists do not carry. */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="block">Block</Label>
            <SelectWithCustom
              id="block"
              name="block"
              value={blockQuery}
              onValueChange={setBlockQuery}
              options={places.blocks}
              placeholder={districtKey ? "Select block" : "Select district first"}
              customPlaceholder="Type the block"
              searchable
              searchPlaceholder="Search block…"
              disabled={!districtKey}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="city">City *</Label>
            <SelectWithCustom
              id="city"
              name="city"
              value={cityQuery}
              onValueChange={setCityQuery}
              options={places.cities}
              placeholder={districtKey ? "Select city" : "Select district first"}
              customPlaceholder="Type the city"
              searchable
              searchPlaceholder="Search city…"
              disabled={!districtKey}
            />
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="pincode">Pincode *</Label>
            <Input
              id="pincode"
              name="pincode"
              placeholder="6-digit PIN"
              inputMode="numeric"
              maxLength={6}
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              autoComplete="off"
            />
            <p className="text-xs text-muted-foreground">
              {pinStatus === "loading" && "Looking up PIN code..."}
              {pinStatus === "found" &&
                "State, district, block, city and coordinates filled from this PIN."}
              {pinStatus === "missing" && "PIN code not found — fill the rest manually."}
              {pinStatus === "idle" && "Enter a PIN to auto-fill the fields above."}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="latitude">Latitude</Label>
            <Input
              id="latitude"
              name="latitude"
              type="number"
              step="any"
              placeholder="e.g., 28.6139"
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="longitude">Longitude</Label>
            <Input
              id="longitude"
              name="longitude"
              type="number"
              step="any"
              placeholder="e.g., 77.2090"
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="country">Country</Label>
          <Select name="country" defaultValue="india">
            <SelectTrigger id="country">
              <SelectValue placeholder="Select country" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="india">India</SelectItem>
              <SelectItem value="usa">United States</SelectItem>
              <SelectItem value="uk">United Kingdom</SelectItem>
              <SelectItem value="canada">Canada</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );
}
