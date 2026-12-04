import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  AdminAccount,
  AttendantAccount,
  CartItem,
  Offer,
  Order,
  Pantry,
  PantryInventoryItem,
  PaymentMethod,
  Product,
  StudentAccount,
  UserRole,
  VerificationStatus,
} from '@/types';
import {
  DEMO_ADMIN,
  DEMO_ATTENDANT,
  INITIAL_INVENTORY,
  INITIAL_OFFERS,
  INITIAL_ORDERS,
  INITIAL_PANTRIES,
  INITIAL_PRODUCTS,
  INITIAL_STUDENTS,
} from '@/data/mockData';
import { authService } from '@/services/authService';
import { orderService } from '@/services/orderService';
import { pantryService } from '@/services/pantryService';
import { isProductExpired } from '@/utils/format';
import { encodePantryQr } from '@/utils/qrPayload';

interface AppState {
  // Active session & role
  activeRole: UserRole | null;
  currentStudentId: string | null;
  attendantAccount: AttendantAccount | null;
  adminAccount: AdminAccount | null;

  // In-memory only (never persisted to localStorage)
  idCardPreviews: Record<string, string>;

  // Master data (persisted for live demo mutations)
  students: StudentAccount[];
  pantries: Pantry[];
  products: Product[];
  inventory: PantryInventoryItem[];
  orders: Order[];
  offers: Offer[];

  // Student shopping session
  selectedPantryId: string | null;
  cart: CartItem[];
  appliedPromoCode: string;

  // Actions: Auth & Role Switching
  loginStudent: (email: string, password: string) => { success: boolean; message: string };
  registerStudent: (payload: {
    name: string;
    email: string;
    password: string;
    universityId: string;
    hostelId: string;
    studentRollNo: string;
  }) => { success: boolean; message: string };
  loginAttendant: (email: string, pantryId: string) => void;
  loginAdmin: (email: string) => void;
  logout: () => void;
  switchDemoRole: (role: UserRole) => void;
  selectStudentDemoAccount: (studentId: string) => void;

  // Actions: Student Verification
  submitVerification: (payload: {
    institutionalEmailVerified?: boolean;
    idCardFileName?: string;
    idCardPreviewUrl?: string;
    simulateStatus?: VerificationStatus;
    rejectionReason?: string;
  }) => void;
  retryVerification: () => void;

  // Actions: Pantry & Cart
  selectPantry: (pantryId: string) => void;
  addToCart: (productId: string, pantryId: string) => { ok: boolean; message?: string };
  updateCartQuantity: (productId: string, quantity: number) => { ok: boolean; message?: string };
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  setPromoCode: (code: string) => void;

  // Actions: Checkout & Orders
  placeSimulatedOrder: (params: {
    paymentMethod: PaymentMethod;
    simulateSuccess: boolean;
    idempotencyKey?: string;
  }) => { success: boolean; order: Order | null; message: string; transactionId: string };

  // Actions: Attendant
  setAttendantPantry: (pantryId: string) => void;
  confirmOrderCollection: (orderId: string) => { success: boolean; message: string; order?: Order };

  // Actions: Admin
  addProduct: (product: Omit<Product, 'id'>, initialStock?: number) => void;
  updateProduct: (productId: string, updates: Partial<Product>) => void;
  deleteProduct: (productId: string) => void;
  updateInventoryItem: (inventoryId: string, updates: Partial<PantryInventoryItem>) => void;
  addPantry: (pantry: Omit<Pantry, 'id' | 'qrValue'>) => void;
  updatePantry: (pantryId: string, updates: Partial<Pantry>) => void;
  deletePantry: (pantryId: string) => void;
  addOffer: (offer: Omit<Offer, 'id'>) => void;
  updateOffer: (offerId: string, updates: Partial<Offer>) => void;
  deleteOffer: (offerId: string) => void;
  resetDemoState: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      activeRole: null,
      currentStudentId: INITIAL_STUDENTS[0].id,
      attendantAccount: null,
      adminAccount: null,
      idCardPreviews: {},

      students: INITIAL_STUDENTS,
      pantries: INITIAL_PANTRIES,
      products: INITIAL_PRODUCTS,
      inventory: INITIAL_INVENTORY,
      orders: INITIAL_ORDERS,
      offers: INITIAL_OFFERS,

      selectedPantryId: INITIAL_PANTRIES[0].id,
      cart: [],
      appliedPromoCode: '',

      loginStudent: (email, password) => {
        const res = authService.authenticateStudent(email, password, get().students);
        if (!res.success || !res.data) {
          return { success: false, message: res.message || 'Login failed' };
        }
        const student = res.data;
        const firstUniPantry = get().pantries.find(
          (p) => p.universityId === student.universityId && p.status === 'open'
        );
        const currentCart = get().cart;
        const cartPantry = get().pantries.find((p) => p.id === currentCart[0]?.pantryId);
        const shouldClearCart =
          !cartPantry || cartPantry.universityId !== student.universityId;

        set({
          activeRole: 'student',
          currentStudentId: student.id,
          selectedPantryId: firstUniPantry?.id ?? null,
          cart: shouldClearCart ? [] : currentCart,
          appliedPromoCode: shouldClearCart ? '' : get().appliedPromoCode,
        });
        return { success: true, message: res.message || 'Signed in' };
      },

      registerStudent: (payload) => {
        const res = authService.registerStudent(
          payload,
          get().students,
          authService.getUniversities()
        );
        if (!res.success || !res.data) {
          return { success: false, message: res.message || 'Registration failed' };
        }
        const newStudent = res.data;
        const firstUniPantry = get().pantries.find(
          (p) => p.universityId === newStudent.universityId && p.status === 'open'
        );
        set((state) => ({
          students: [newStudent, ...state.students],
          activeRole: 'student',
          currentStudentId: newStudent.id,
          selectedPantryId: firstUniPantry?.id ?? null,
          cart: [],
          appliedPromoCode: '',
        }));
        return { success: true, message: res.message || 'Registered' };
      },

      loginAttendant: (email, pantryId) => {
        const pantry = get().pantries.find((p) => p.id === pantryId);
        set({
          activeRole: 'attendant',
          attendantAccount: {
            ...DEMO_ATTENDANT,
            email: email.trim() || DEMO_ATTENDANT.email,
            name: pantry?.attendantName || DEMO_ATTENDANT.name,
            assignedPantryId: pantryId,
          },
        });
      },

      loginAdmin: (email) => {
        set({
          activeRole: 'admin',
          adminAccount: {
            ...DEMO_ADMIN,
            email: email.trim() || DEMO_ADMIN.email,
          },
        });
      },

      logout: () => {
        set({ activeRole: null });
      },

      switchDemoRole: (role) => {
        if (role === 'student') {
          const current =
            get().students.find((s) => s.id === get().currentStudentId) || get().students[0];
          const firstUniPantry = get().pantries.find(
            (p) => p.universityId === current.universityId && p.status === 'open'
          );
          const selected = get().pantries.find((p) => p.id === get().selectedPantryId);
          const validSelectedId =
            selected && selected.universityId === current.universityId && selected.status === 'open'
              ? selected.id
              : firstUniPantry?.id || null;

          set({
            activeRole: 'student',
            currentStudentId: current.id,
            selectedPantryId: validSelectedId,
          });
        } else if (role === 'attendant') {
          const openPantries = get().pantries.filter((p) => p.status !== 'maintenance');
          const existing = get().attendantAccount;
          set({
            activeRole: 'attendant',
            attendantAccount: existing || {
              ...DEMO_ATTENDANT,
              assignedPantryId: openPantries[0]?.id || DEMO_ATTENDANT.assignedPantryId,
            },
          });
        } else {
          set({
            activeRole: 'admin',
            adminAccount: get().adminAccount || DEMO_ADMIN,
          });
        }
      },

      selectStudentDemoAccount: (studentId) => {
        const student = get().students.find((s) => s.id === studentId);
        if (!student) return;
        const firstUniPantry = get().pantries.find(
          (p) => p.universityId === student.universityId && p.status === 'open'
        );
        set({
          activeRole: 'student',
          currentStudentId: student.id,
          selectedPantryId: firstUniPantry?.id ?? null,
          cart: [],
          appliedPromoCode: '',
        });
      },

      submitVerification: (payload) => {
        const studentId = get().currentStudentId;
        if (!studentId) return;
        set((state) => ({
          idCardPreviews: payload.idCardPreviewUrl
            ? { ...state.idCardPreviews, [studentId]: payload.idCardPreviewUrl }
            : state.idCardPreviews,
          students: state.students.map((s) => {
            if (s.id !== studentId) return s;
            const nextStatus = payload.simulateStatus ?? 'pending';
            return {
              ...s,
              institutionalEmailVerified:
                payload.institutionalEmailVerified ?? s.institutionalEmailVerified,
              idCardFileName: payload.idCardFileName ?? s.idCardFileName,
              verificationStatus: nextStatus,
              rejectionReason:
                nextStatus === 'rejected'
                  ? payload.rejectionReason ||
                    'Student ID photo could not be matched with university registry. Please retry with a clear ID card.'
                  : undefined,
            };
          }),
        }));
      },

      retryVerification: () => {
        const studentId = get().currentStudentId;
        if (!studentId) return;
        set((state) => ({
          students: state.students.map((s) =>
            s.id === studentId
              ? { ...s, verificationStatus: 'pending', rejectionReason: undefined }
              : s
          ),
        }));
      },

      selectPantry: (pantryId) => {
        const currentCart = get().cart;
        const hasDifferentPantryItems =
          currentCart.length > 0 && currentCart[0].pantryId !== pantryId;
        set({
          selectedPantryId: pantryId,
          cart: hasDifferentPantryItems ? [] : currentCart,
          appliedPromoCode: hasDifferentPantryItems ? '' : get().appliedPromoCode,
        });
      },

      addToCart: (productId, pantryId) => {
        const state = get();
        const student = state.students.find((s) => s.id === state.currentStudentId);
        if (!student || student.verificationStatus !== 'verified') {
          return { ok: false, message: 'Only verified students can add items to cart.' };
        }
        const pantry = state.pantries.find((p) => p.id === pantryId);
        if (!pantry || pantry.status !== 'open') {
          return { ok: false, message: 'This pantry is currently unavailable.' };
        }
        if (pantry.universityId !== student.universityId) {
          return { ok: false, message: 'You can only shop from pantries at your university.' };
        }
        const product = state.products.find((p) => p.id === productId);
        if (!product || !product.isActive) {
          return { ok: false, message: 'Product is not available.' };
        }
        const inv = state.inventory.find(
          (i) => i.pantryId === pantryId && i.productId === productId
        );
        if (!inv || inv.availableQty <= 0) {
          return { ok: false, message: 'This item is out of stock at this pantry.' };
        }
        if (isProductExpired(inv.expiryDate)) {
          return { ok: false, message: 'Expired items cannot be purchased.' };
        }

        const baseCart =
          state.cart.length > 0 && state.cart[0].pantryId !== pantryId ? [] : state.cart;
        const existing = baseCart.find((c) => c.productId === productId);
        const nextQty = (existing?.quantity ?? 0) + 1;

        if (nextQty > inv.availableQty) {
          return {
            ok: false,
            message: `Only ${inv.availableQty} unit(s) available in pantry stock.`,
          };
        }

        const updatedCart = existing
          ? baseCart.map((c) => (c.productId === productId ? { ...c, quantity: nextQty } : c))
          : [...baseCart, { productId, pantryId, quantity: 1 }];

        set({
          selectedPantryId: pantryId,
          cart: updatedCart,
        });
        return { ok: true };
      },

      updateCartQuantity: (productId, quantity) => {
        const state = get();
        if (quantity <= 0) {
          set({ cart: state.cart.filter((c) => c.productId !== productId) });
          return { ok: true };
        }
        const item = state.cart.find((c) => c.productId === productId);
        if (!item) return { ok: false, message: 'Item not found in cart.' };
        const product = state.products.find((p) => p.id === productId);
        if (!product || !product.isActive) {
          return { ok: false, message: 'Product is no longer active.' };
        }
        const inv = state.inventory.find(
          (i) => i.pantryId === item.pantryId && i.productId === productId
        );
        if (!inv || inv.availableQty <= 0 || isProductExpired(inv.expiryDate)) {
          return { ok: false, message: 'Item is no longer purchasable.' };
        }
        if (quantity > inv.availableQty) {
          return {
            ok: false,
            message: `Maximum ${inv.availableQty} unit(s) available at this pantry.`,
          };
        }
        set({
          cart: state.cart.map((c) =>
            c.productId === productId ? { ...c, quantity } : c
          ),
        });
        return { ok: true };
      },

      removeFromCart: (productId) => {
        set((state) => ({
          cart: state.cart.filter((c) => c.productId !== productId),
        }));
      },

      clearCart: () => {
        set({ cart: [], appliedPromoCode: '' });
      },

      setPromoCode: (code) => {
        set({ appliedPromoCode: code.trim().toUpperCase() });
      },

      placeSimulatedOrder: ({ paymentMethod, simulateSuccess, idempotencyKey }) => {
        const state = get();

        // Check idempotency key first to guarantee repeated submissions never double-charge or duplicate orders
        if (idempotencyKey) {
          const existingDuplicate = state.orders.find(
            (o) => o.idempotencyKey && o.idempotencyKey === idempotencyKey
          );
          if (existingDuplicate) {
            return {
              success: true,
              order: existingDuplicate,
              message: 'Duplicate checkout request prevented. Showing your existing order.',
              transactionId: existingDuplicate.transactionId,
            };
          }
        }

        const student = state.students.find((s) => s.id === state.currentStudentId);
        if (!student || student.verificationStatus !== 'verified') {
          return {
            success: false,
            order: null,
            message: 'Student verification is required before placing an order.',
            transactionId: 'N/A',
          };
        }
        const pantryId = state.cart[0]?.pantryId || state.selectedPantryId;
        const pantry = state.pantries.find((p) => p.id === pantryId);
        if (!pantry || pantry.status !== 'open') {
          return {
            success: false,
            order: null,
            message: 'Selected pantry is not open for orders.',
            transactionId: 'N/A',
          };
        }
        if (pantry.universityId !== student.universityId) {
          return {
            success: false,
            order: null,
            message: 'You cannot place an order for another university pantry.',
            transactionId: 'N/A',
          };
        }
        const invCheck = orderService.validateCartAgainstInventory(
          state.cart,
          pantry.id,
          state.products,
          state.inventory
        );
        if (!invCheck.success) {
          return {
            success: false,
            order: null,
            message: invCheck.message || 'Inventory validation failed.',
            transactionId: 'N/A',
          };
        }

        const totals = orderService.calculateCartTotals(
          state.cart,
          state.products,
          state.offers,
          state.appliedPromoCode
        );

        const result = orderService.createSimulatedOrder({
          student,
          pantry,
          totals,
          paymentMethod,
          simulateSuccess,
          existingOrders: state.orders,
          idempotencyKey,
        });

        // Business rule: Failed payment must NOT permanently deduct inventory
        if (!result.success || !result.data.order) {
          return {
            success: false,
            order: null,
            message: result.message || 'Payment failed.',
            transactionId: result.data.transactionId,
          };
        }

        const createdOrder = result.data.order;

        // Deduct ONLY the ordered pantry's inventory on confirmed payment
        const updatedInventory = state.inventory.map((inv) => {
          if (inv.pantryId !== pantry.id) return inv;
          const ordered = state.cart.find((c) => c.productId === inv.productId);
          if (!ordered) return inv;
          return {
            ...inv,
            availableQty: Math.max(0, inv.availableQty - ordered.quantity),
          };
        });

        set({
          inventory: updatedInventory,
          orders: [createdOrder, ...state.orders],
          cart: [],
          appliedPromoCode: '',
        });

        return {
          success: true,
          order: createdOrder,
          message: result.message || 'Order placed!',
          transactionId: result.data.transactionId,
        };
      },

      setAttendantPantry: (pantryId) => {
        const pantry = get().pantries.find((p) => p.id === pantryId);
        set((state) => ({
          attendantAccount: state.attendantAccount
            ? {
                ...state.attendantAccount,
                assignedPantryId: pantryId,
                name: pantry?.attendantName || state.attendantAccount.name,
              }
            : { ...DEMO_ATTENDANT, assignedPantryId: pantryId },
        }));
      },

      confirmOrderCollection: (orderId) => {
        const state = get();
        const order = state.orders.find((o) => o.id === orderId);
        if (!order) {
          return { success: false, message: 'Order record not found.' };
        }
        if (order.collectionStatus === 'collected') {
          return {
            success: false,
            message: 'This order has already been collected and cannot be redeemed again.',
          };
        }
        if (order.paymentStatus !== 'paid') {
          return { success: false, message: 'Cannot hand over an unpaid order.' };
        }
        if (order.collectionStatus === 'cancelled') {
          return { success: false, message: 'Cancelled orders cannot be handed over.' };
        }
        const assignedPantryId = state.attendantAccount?.assignedPantryId;
        if (assignedPantryId && order.pantryId !== assignedPantryId) {
          return { success: false, message: 'This receipt belongs to a different pantry.' };
        }

        const attendantName = state.attendantAccount?.name || DEMO_ATTENDANT.name;
        const collectedAt = new Date().toISOString();
        let updatedOrder: Order | undefined;

        set({
          orders: state.orders.map((o) => {
            if (o.id !== orderId) return o;
            updatedOrder = {
              ...o,
              collectionStatus: 'collected',
              collectedAt,
              collectedBy: attendantName,
            };
            return updatedOrder;
          }),
        });

        return {
          success: true,
          message: `Order ${order.id} marked as Collected.`,
          order: updatedOrder,
        };
      },

      addProduct: (productData, initialStock = 20) => {
        const newProduct: Product = {
          ...productData,
          id: `prod-${Date.now().toString(36)}`,
        };
        const openPantries = get().pantries.filter((p) => p.status !== 'maintenance');
        const defaultExpiry = new Date();
        defaultExpiry.setDate(defaultExpiry.getDate() + 90);
        const expiryYmd = defaultExpiry.toISOString().slice(0, 10);

        const newInvRows: PantryInventoryItem[] = openPantries.map((p) => ({
          id: `inv-${p.id}-${newProduct.id}`,
          pantryId: p.id,
          productId: newProduct.id,
          availableQty: Math.max(0, initialStock),
          reservedQty: 0,
          reorderThreshold: 8,
          expiryDate: expiryYmd,
        }));

        set((state) => ({
          products: [newProduct, ...state.products],
          inventory: [...state.inventory, ...newInvRows],
        }));
      },

      updateProduct: (productId, updates) => {
        set((state) => ({
          products: state.products.map((p) =>
            p.id === productId ? { ...p, ...updates } : p
          ),
          // If product is deactivated, remove it from active shopping cart
          cart:
            updates.isActive === false
              ? state.cart.filter((c) => c.productId !== productId)
              : state.cart,
        }));
      },

      deleteProduct: (productId) => {
        set((state) => ({
          products: state.products.filter((p) => p.id !== productId),
          inventory: state.inventory.filter((i) => i.productId !== productId),
          cart: state.cart.filter((c) => c.productId !== productId),
        }));
      },

      updateInventoryItem: (inventoryId, updates) => {
        set((state) => ({
          inventory: state.inventory.map((inv) => {
            if (inv.id !== inventoryId) return inv;
            return {
              ...inv,
              ...updates,
              availableQty:
                updates.availableQty !== undefined
                  ? Math.max(0, Math.floor(Number.isFinite(updates.availableQty) ? updates.availableQty : 0))
                  : inv.availableQty,
              reservedQty:
                updates.reservedQty !== undefined
                  ? Math.max(0, Math.floor(Number.isFinite(updates.reservedQty) ? updates.reservedQty : 0))
                  : inv.reservedQty,
              reorderThreshold:
                updates.reorderThreshold !== undefined
                  ? Math.max(1, updates.reorderThreshold)
                  : inv.reorderThreshold,
            };
          }),
        }));
      },

      addPantry: (pantryData) => {
        const newPantry: Pantry = {
          ...pantryData,
          id: `pantry-${Date.now().toString(36)}`,
          qrValue: encodePantryQr(pantryData.code),
        };
        const defaultRows =
          newPantry.status !== 'maintenance'
            ? pantryService.createDefaultInventoryForPantry(
                newPantry.id,
                get().products,
                get().inventory
              )
            : [];
        set((state) => ({
          pantries: [...state.pantries, newPantry],
          inventory: [...state.inventory, ...defaultRows],
        }));
      },

      updatePantry: (pantryId, updates) => {
        set((state) => {
          const updatedPantries = state.pantries.map((p) => {
            if (p.id !== pantryId) return p;
            const nextCode = updates.code ?? p.code;
            return {
              ...p,
              ...updates,
              qrValue: encodePantryQr(nextCode),
            };
          });

          const updatedPantry = updatedPantries.find((p) => p.id === pantryId);
          const missingRows =
            updatedPantry && updatedPantry.status === 'open'
              ? pantryService.createDefaultInventoryForPantry(
                  pantryId,
                  state.products,
                  state.inventory
                )
              : [];

          // If a pantry is closed/maintenance, clear any cart tied to that pantry
          const cartShouldClear =
            updates.status &&
            updates.status !== 'open' &&
            state.cart[0]?.pantryId === pantryId;

          return {
            pantries: updatedPantries,
            inventory: [...state.inventory, ...missingRows],
            cart: cartShouldClear ? [] : state.cart,
          };
        });
      },

      deletePantry: (pantryId) => {
        set((state) => {
          const pantries = state.pantries.filter((pantry) => pantry.id !== pantryId);
          const fallbackPantry = pantries.find((pantry) => pantry.status === 'open') ?? pantries[0];
          const cartUsesPantry = state.cart.some((item) => item.pantryId === pantryId);
          return {
            pantries,
            inventory: state.inventory.filter((item) => item.pantryId !== pantryId),
            selectedPantryId: state.selectedPantryId === pantryId ? fallbackPantry?.id ?? null : state.selectedPantryId,
            cart: cartUsesPantry ? [] : state.cart,
            appliedPromoCode: cartUsesPantry ? '' : state.appliedPromoCode,
            attendantAccount: state.attendantAccount?.assignedPantryId === pantryId
              ? { ...state.attendantAccount, assignedPantryId: fallbackPantry?.id ?? DEMO_ATTENDANT.assignedPantryId }
              : state.attendantAccount,
          };
        });
      },

      addOffer: (offerData) => {
        const newOffer: Offer = {
          ...offerData,
          id: `off-${Date.now().toString(36)}`,
          code: offerData.code.trim().toUpperCase(),
        };
        set((state) => ({ offers: [newOffer, ...state.offers] }));
      },

      updateOffer: (offerId, updates) => {
        set((state) => ({
          offers: state.offers.map((o) =>
            o.id === offerId ? { ...o, ...updates } : o
          ),
        }));
      },

      deleteOffer: (offerId) => {
        set((state) => ({
          offers: state.offers.filter((o) => o.id !== offerId),
        }));
      },

      resetDemoState: () => {
        localStorage.removeItem('swiggy-campus-pantry-storage');
        authService.resetMockCredentials();
        set({
          activeRole: null,
          currentStudentId: INITIAL_STUDENTS[0].id,
          attendantAccount: null,
          adminAccount: null,
          idCardPreviews: {},
          students: INITIAL_STUDENTS,
          pantries: INITIAL_PANTRIES,
          products: INITIAL_PRODUCTS,
          inventory: INITIAL_INVENTORY,
          orders: INITIAL_ORDERS,
          offers: INITIAL_OFFERS,
          selectedPantryId: INITIAL_PANTRIES[0].id,
          cart: [],
          appliedPromoCode: '',
        });
      },
    }),
    {
      name: 'swiggy-campus-pantry-storage',
      // Never persist sensitive documents (idCardPreviews) or passwords to localStorage
      partialize: (state) => ({
        activeRole: state.activeRole,
        currentStudentId: state.currentStudentId,
        attendantAccount: state.attendantAccount,
        adminAccount: state.adminAccount,
        students: state.students,
        pantries: state.pantries,
        products: state.products,
        inventory: state.inventory,
        orders: state.orders,
        offers: state.offers,
        selectedPantryId: state.selectedPantryId,
        cart: state.cart,
        appliedPromoCode: state.appliedPromoCode,
      }),
    }
  )
);
