export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
];

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ORDER_TRANSITIONS = {
  pending: ['accepted', 'rejected', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['out_for_delivery', 'delivered', 'cancelled'],
  out_for_delivery: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
  rejected: [],
};

export function getAllowedNextOrderStatuses(currentStatus) {
  return ORDER_TRANSITIONS[currentStatus] || [];
}

export function isLegalOrderTransition(fromStatus, toStatus) {
  return getAllowedNextOrderStatuses(fromStatus).includes(toStatus);
}

export function validateImageFile(file) {
  if (!file) return 'No file selected.';
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type)) {
    return 'Unsupported file type. Allowed: JPEG, PNG, WebP, AVIF.';
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return 'File exceeds the 5 MB maximum upload size.';
  }
  return null;
}

export function validateProductPricing({ pricePaise, mrpPaise, promoPricePaise, promoStartsAt, promoEndsAt }) {
  const errors = {};
  if (pricePaise === null || pricePaise < 0) {
    errors.price = 'Selling price must be ₹0.00 or greater.';
  }
  if (mrpPaise !== null && mrpPaise < pricePaise) {
    errors.mrp = 'Reference MRP must be greater than or equal to the selling price.';
  }
  if (promoPricePaise !== null) {
    if (promoPricePaise < 0 || (pricePaise !== null && promoPricePaise > pricePaise)) {
      errors.promoPrice = 'Promotional price must be between ₹0.00 and the selling price.';
    }
  }
  if (promoStartsAt && promoEndsAt && new Date(promoEndsAt) <= new Date(promoStartsAt)) {
    errors.promoWindow = 'Promotion end time must be after start time.';
  }
  return errors;
}

export function validateCoupon({ code, discountType, discountValue, startsAt, endsAt }) {
  const errors = {};
  if (!code || code.trim().length < 2) {
    errors.code = 'Coupon code must be at least 2 characters.';
  }
  if (!discountValue || Number(discountValue) <= 0) {
    errors.discountValue = 'Discount value must be greater than zero.';
  }
  if (discountType === 'percentage' && (Number(discountValue) < 1 || Number(discountValue) > 100)) {
    errors.discountValue = 'Percentage discount must be between 1 and 100.';
  }
  if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) {
    errors.window = 'Expiry date must be after start date.';
  }
  return errors;
}
