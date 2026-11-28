export interface SupportContact {
  id: "mido" | "nada";
  nameAr: string;
  nameEn: string;
  phone: string; // digits only, international format without +
  whatsappUrl: string;
}

const normalizeWaNumber = (phone: string) => {
  const digits = phone.replace(/\D/g, "");
  return digits.startsWith("20") ? digits : `20${digits.replace(/^0+/, "")}`;
};

const buildUrl = (phone: string) => `https://wa.me/${normalizeWaNumber(phone)}`;

// Single source of truth for support WhatsApp numbers (Footer + activation flow).
export const SUPPORT_CONTACTS: Record<"mido" | "nada", SupportContact> = {
  mido: {
    id: "mido",
    nameAr: "مستر ميدو",
    nameEn: "Mr. Mido",
    phone: "201003157008",
    whatsappUrl: buildUrl("201003157008"),
  },
  nada: {
    id: "nada",
    nameAr: "الميس ندى",
    nameEn: "Miss Nada",
    phone: "201095071752",
    whatsappUrl: buildUrl("201095071752"),
  },
};

export const SUPPORT_CONTACT_LIST: SupportContact[] = [SUPPORT_CONTACTS.mido, SUPPORT_CONTACTS.nada];
