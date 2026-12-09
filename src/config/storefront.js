// Storefront configuration switches
export const REQUIRE_LOGIN_TO_CHECKOUT = true;

// Public contact details shown on the home page, footer and Contact page.
// Values saved in Admin > Settings (brand_profile) override email and phone.
export const STORE_CONTACT = {
  email: 'freshora@gmail.com',
  phone: '+91 000 000 0000',
  whatsapp: '919876543210', // digits only, with country code
  address: 'Mangaluru, Karnataka, India',
  hours: '9 AM – 10 PM',
};

export function resolveContact(brand = {}) {
  const email =
    brand.contact_email && brand.contact_email !== 'yourmail@gmail.com'
      ? brand.contact_email
      : STORE_CONTACT.email;
  const phone =
    brand.contact_phone && brand.contact_phone !== '+91 98765 43210'
      ? brand.contact_phone
      : STORE_CONTACT.phone;
  return {
    email,
    phone,
    whatsapp: STORE_CONTACT.whatsapp,
    address: STORE_CONTACT.address,
    hours: STORE_CONTACT.hours,
  };
}
