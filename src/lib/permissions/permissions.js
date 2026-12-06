export const PERMISSIONS = {
  // Workspace access gates
  ADMIN_PANEL_ACCESS: 'admin.panel.access',
  STAFF_PANEL_ACCESS: 'staff.panel.access',

  // Phase 1 Admin permissions
  DASHBOARD_VIEW: 'dashboard.view',
  CATEGORIES_MANAGE: 'categories.manage',
  PRODUCTS_VIEW: 'products.view',
  PRODUCTS_MANAGE: 'products.manage',
  INVENTORY_VIEW: 'inventory.view',
  INVENTORY_ADJUST: 'inventory.adjust',
  SUPPLIERS_MANAGE: 'suppliers.manage',
  COUPONS_MANAGE: 'coupons.manage',
  ORDERS_VIEW: 'orders.view',
  ORDERS_MANAGE: 'orders.manage',
  CUSTOMERS_VIEW: 'customers.view',
  CUSTOMERS_VIEW_PII: 'customers.view_pii',
  BANNERS_MANAGE: 'banners.manage',
  DELIVERY_MANAGE: 'delivery.manage',
  DELIVERY_PAUSE: 'delivery.pause',
  TAX_VIEW: 'tax.view',
  TAX_MANAGE: 'tax.manage',
  SETTINGS_VIEW: 'settings.view',
  SETTINGS_MANAGE: 'settings.manage',
  ROLES_MANAGE: 'roles.manage',
  NOTIFICATIONS_VIEW: 'notifications.view',
  LOGS_VIEW: 'logs.view',

  // Phase 3 Staff operational permissions
  STAFF_DASHBOARD_VIEW: 'staff.dashboard.view',
  STAFF_NOTIFICATIONS_VIEW_OWN: 'staff.notifications.view_own',
  ORDERS_VIEW_QUEUE: 'orders.view_queue',
  ORDERS_VIEW_ASSIGNED: 'orders.view_assigned',
  ORDERS_VIEW_LIMITED_CUSTOMER: 'orders.view_limited_customer_details',
  ORDERS_ACCEPT: 'orders.accept',
  ORDERS_UPDATE_PREP: 'orders.update_preparation_status',
  ORDERS_MARK_READY: 'orders.mark_ready',
  ORDERS_ASSIGN: 'orders.assign',
  ORDERS_CANCEL: 'orders.cancel',
  ORDERS_ADD_NOTE: 'orders.add_internal_note',
  KITCHEN_QUEUE_VIEW: 'kitchen.queue.view',
  KITCHEN_PREP_START: 'kitchen.preparation.start',
  KITCHEN_PREP_COMPLETE: 'kitchen.preparation.complete',
  PRODUCTS_VIEW_OPERATIONAL: 'products.view_operational',
  PRODUCTS_UPDATE_SOLD_OUT: 'products.update_sold_out',
  INVENTORY_RECORD_WASTE: 'inventory.record_waste',
  SUPPORT_VIEW_ASSIGNED: 'support.view_assigned',
  SUPPORT_ADD_NOTE: 'support.add_internal_note',
  SUPPORT_UPDATE_STATUS: 'support.update_ticket_status',
  DELIVERY_VIEW_ASSIGNED: 'delivery.view_assigned',
  DELIVERY_VIEW_ASSIGNED_ADDRESS: 'delivery.view_assigned_address',
  DELIVERY_UPDATE_STATUS: 'delivery.update_status',
  ACTIVITY_VIEW_OWN: 'activity.view_own',
  REPORTS_VIEW_OWN_PERFORMANCE: 'reports.view_own_performance',
  REPORTS_VIEW_TEAM_PERFORMANCE: 'reports.view_team_performance',
};

export function hasPermission(access, code) {
  if (!access?.is_active) return false;
  if (access.roles?.includes('owner')) return true;
  return Boolean(access.permissions?.includes(code));
}

export function hasAnyPermission(access, codes = []) {
  if (!access?.is_active) return false;
  if (access.roles?.includes('owner')) return true;
  return codes.some((code) => access.permissions?.includes(code));
}
