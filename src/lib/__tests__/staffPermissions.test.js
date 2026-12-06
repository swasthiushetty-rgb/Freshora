import { describe, expect, it } from 'vitest';
import {
  hasAnyPermission,
  hasPermission,
  PERMISSIONS,
} from '../permissions/permissions';

describe('Phase 3 RBAC permission helpers & workspace boundaries', () => {
  it('denies all permissions when account is inactive or missing', () => {
    const suspendedKitchen = {
      is_active: false,
      roles: ['kitchen_staff'],
      permissions: [PERMISSIONS.STAFF_PANEL_ACCESS, PERMISSIONS.KITCHEN_QUEUE_VIEW],
    };

    expect(hasPermission(null, PERMISSIONS.STAFF_PANEL_ACCESS)).toBe(false);
    expect(hasPermission(suspendedKitchen, PERMISSIONS.STAFF_PANEL_ACCESS)).toBe(false);
    expect(
      hasAnyPermission(suspendedKitchen, [
        PERMISSIONS.KITCHEN_QUEUE_VIEW,
        PERMISSIONS.ORDERS_VIEW_QUEUE,
      ])
    ).toBe(false);
  });

  it('keeps Admin Panel access separate from Staff Panel access', () => {
    const kitchenStaffAccess = {
      is_active: true,
      roles: ['kitchen_staff'],
      permissions: [
        PERMISSIONS.STAFF_PANEL_ACCESS,
        PERMISSIONS.KITCHEN_QUEUE_VIEW,
        PERMISSIONS.KITCHEN_PREP_START,
        PERMISSIONS.KITCHEN_PREP_COMPLETE,
      ],
    };

    expect(hasPermission(kitchenStaffAccess, PERMISSIONS.STAFF_PANEL_ACCESS)).toBe(true);
    expect(hasPermission(kitchenStaffAccess, PERMISSIONS.ADMIN_PANEL_ACCESS)).toBe(false);
    expect(hasPermission(kitchenStaffAccess, PERMISSIONS.ROLES_MANAGE)).toBe(false);
    expect(hasPermission(kitchenStaffAccess, PERMISSIONS.TAX_MANAGE)).toBe(false);
  });

  it('grants full access to active owner regardless of individual permission codes', () => {
    const ownerAccess = {
      is_active: true,
      roles: ['owner'],
      permissions: [],
    };

    expect(hasPermission(ownerAccess, PERMISSIONS.ADMIN_PANEL_ACCESS)).toBe(true);
    expect(hasPermission(ownerAccess, PERMISSIONS.STAFF_PANEL_ACCESS)).toBe(true);
    expect(hasPermission(ownerAccess, PERMISSIONS.ROLES_MANAGE)).toBe(true);
  });

  it('evaluates multi-permission checks accurately for role-scoped staff tabs', () => {
    const deliveryAccess = {
      is_active: true,
      roles: ['delivery_staff'],
      permissions: [
        PERMISSIONS.STAFF_PANEL_ACCESS,
        PERMISSIONS.DELIVERY_VIEW_ASSIGNED,
        PERMISSIONS.DELIVERY_VIEW_ASSIGNED_ADDRESS,
        PERMISSIONS.DELIVERY_UPDATE_STATUS,
      ],
    };

    expect(
      hasAnyPermission(deliveryAccess, [
        PERMISSIONS.DELIVERY_VIEW_ASSIGNED,
        PERMISSIONS.ORDERS_ASSIGN,
      ])
    ).toBe(true);

    expect(
      hasAnyPermission(deliveryAccess, [
        PERMISSIONS.INVENTORY_ADJUST,
        PERMISSIONS.SUPPORT_VIEW_ASSIGNED,
      ])
    ).toBe(false);
  });
});
