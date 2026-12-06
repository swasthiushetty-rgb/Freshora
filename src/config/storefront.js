// Storefront configuration switches
export const REQUIRE_LOGIN_TO_CHECKOUT = true;

// Public contact details shown on the home page, footer and Contact page.
// Values saved in Admin > Settings (brand_profile) override email and phone.
export const STORE_CONTACT = {
  email: 'yourmail@gmail.com',
  phone: '+91 98765 43210',
  whatsapp: '919876543210', // digits only, with country code
  address: 'Mangaluru, Karnataka, India',
  hours: '9 AM – 10 PM',
};

export function resolveContact(brand = {}) {
  return {
    email: brand.contact_email || STORE_CONTACT.email,
    phone: brand.contact_phone || STORE_CONTACT.phone,
    whatsapp: STORE_CONTACT.whatsapp,
    address: STORE_CONTACT.address,
    hours: STORE_CONTACT.hours,
  };
}