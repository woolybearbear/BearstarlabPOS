import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import * as service from "./service";

const staffRole = z.enum(["owner", "manager", "cashier"]);
const paymentMethod = z.enum(["cash", "linepay", "transfer"]);
const refundMethod = z.enum(["cash", "card", "linepay", "transfer", "store_credit"]);

const productInput = z.object({
  name: z.string().trim().min(1, "請輸入商品名稱").max(160),
  brand: z.string().trim().max(120).optional().nullable(),
  sku: z.string().trim().min(1, "請輸入 SKU").max(64),
  barcode: z.string().trim().max(64).optional().nullable(),
  categoryId: z.number().int().positive().optional().nullable(),
  salesType: z.enum(["supply", "live_animal"]).default("supply"),
  price: z.number().int().min(0),
  cost: z.number().int().min(0),
  stock: z.number().int().min(0),
  safetyStock: z.number().int().min(0),
  unit: z.string().trim().min(1).max(16),
  description: z.string().trim().max(2000).optional().nullable(),
  variantName: z.string().trim().max(100).optional().nullable(),
  emoji: z.string().trim().max(16).optional().default(""),
  active: z.boolean(),
});

const customerInput = z.object({
  name: z.string().trim().min(1, "請輸入會員姓名").max(80),
  phone: z.string().trim().min(6, "請輸入手機號碼").max(32),
  birthday: z.string().trim().max(10).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

const supplierInput = z.object({
  name: z.string().trim().min(1, "請輸入供應商名稱").max(120),
  contactName: z.string().trim().max(80).optional().nullable(),
  phone: z.string().trim().max(32).optional().nullable(),
  email: z.string().trim().max(160).optional().nullable(),
  address: z.string().trim().max(255).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
  active: z.boolean().optional(),
});

export const posRouter = router({
  dashboard: router({
    get: protectedProcedure.query(() => service.getDashboard()),
  }),

  settings: router({
    get: protectedProcedure.query(() => service.getSettings()),
    update: protectedProcedure
      .input(
        z.object({
          storeName: z.string().trim().min(1).max(120),
          taxId: z.string().trim().max(32),
          phone: z.string().trim().max(32),
          address: z.string().trim().max(255),
          receiptFooter: z.string().trim().max(1000).optional().nullable(),
          taxRate: z.number().int().min(0).max(30),
          pointsRate: z.number().int().min(1).max(10000),
          pointsValue: z.number().int().min(1).max(100),
          linePayFeeRateBps: z.number().int().min(0).max(1000),
          lowStockThreshold: z.number().int().min(0).max(9999),
          allowNegativeStock: z.boolean(),
        })
      )
      .mutation(({ input }) => service.updateSettings(input)),
  }),

  staff: router({
    list: protectedProcedure.input(z.object({ includeInactive: z.boolean().optional() }).optional()).query(({ input }) =>
      service.listStaff(input?.includeInactive)
    ),
    create: protectedProcedure
      .input(
        z.object({
          name: z.string().trim().min(1, "請輸入員工姓名").max(80),
          role: staffRole,
          phone: z.string().trim().max(32).optional().nullable(),
          color: z.string().trim().max(16).optional(),
        })
      )
      .mutation(({ input }) => service.createStaff({ ...input, active: true })),
    update: protectedProcedure
      .input(
        z.object({
          id: z.number().int().positive(),
          name: z.string().trim().min(1).max(80).optional(),
          role: staffRole.optional(),
          phone: z.string().trim().max(32).optional().nullable(),
          color: z.string().trim().max(16).optional(),
          active: z.boolean().optional(),
        })
      )
      .mutation(({ input }) => {
        const { id, ...values } = input;
        return service.updateStaff(id, values);
      }),
  }),

  categories: router({
    list: protectedProcedure.query(() => service.listCategories()),
    create: protectedProcedure
      .input(
        z.object({
          name: z.string().trim().min(1).max(80),
          color: z.string().trim().max(16).optional(),
          icon: z.string().trim().max(32).optional(),
          sortOrder: z.number().int().optional(),
        })
      )
      .mutation(({ input }) => service.createCategory({ ...input, active: true })),
    update: protectedProcedure
      .input(
        z.object({
          id: z.number().int().positive(),
          name: z.string().trim().min(1).max(80).optional(),
          color: z.string().trim().max(16).optional(),
          icon: z.string().trim().max(32).optional(),
          sortOrder: z.number().int().optional(),
          active: z.boolean().optional(),
        })
      )
      .mutation(({ input }) => {
        const { id, ...values } = input;
        return service.updateCategory(id, values);
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(({ input }) => service.deleteCategory(input.id)),
  }),

  products: router({
    list: protectedProcedure
      .input(
        z
          .object({
            search: z.string().optional(),
            categoryId: z.number().int().positive().optional(),
            status: z.enum(["active", "inactive", "all"]).optional(),
            lowStock: z.boolean().optional(),
            includeInactive: z.boolean().optional(),
          })
          .optional()
      )
      .query(({ input }) => service.listProducts(input ?? {})),
    get: protectedProcedure.input(z.object({ id: z.number().int().positive() })).query(({ input }) => service.getProduct(input.id)),
    create: protectedProcedure.input(productInput).mutation(({ input }) =>
      service.createProduct({
        ...input,
        barcode: input.barcode || null,
        brand: input.brand || null,
        categoryId: input.categoryId || null,
        description: input.description || null,
        variantName: input.variantName || null,
        emoji: input.emoji ?? "",
      })
    ),
    createVariants: protectedProcedure
      .input(z.object({
        name: z.string().trim().min(1, "請輸入商品名稱").max(160),
        brand: z.string().trim().max(120).optional().nullable(),
        categoryId: z.number().int().positive().optional().nullable(),
        salesType: z.enum(["supply", "live_animal"]).default("supply"),
        safetyStock: z.number().int().min(0),
        unit: z.string().trim().min(1).max(16),
        description: z.string().trim().max(2000).optional().nullable(),
        variants: z.array(z.object({
          variantName: z.string().trim().min(1, "請填寫規格名稱").max(100),
          sku: z.string().trim().min(1, "請輸入 SKU").max(64),
          barcode: z.string().trim().max(64).optional().nullable(),
          price: z.number().int().min(0),
          cost: z.number().int().min(0),
          stock: z.number().int().min(0),
        })).min(2, "規格商品至少需要兩種規格").max(30),
      }))
      .mutation(({ input }) => service.createProductVariants({
        ...input,
        brand: input.brand || null,
        categoryId: input.categoryId || null,
        description: input.description || null,
      })),
    convertToVariants: protectedProcedure
      .input(z.object({
        id: z.number().int().positive(),
        name: z.string().trim().min(1, "請輸入商品名稱").max(160),
        firstVariantName: z.string().trim().min(1, "請填寫第一個規格名稱").max(100),
        variants: z.array(z.object({
          variantName: z.string().trim().min(1, "請填寫規格名稱").max(100),
          sku: z.string().trim().min(1, "請輸入 SKU").max(64),
          barcode: z.string().trim().max(64).optional().nullable(),
          price: z.number().int().min(0),
          cost: z.number().int().min(0),
          stock: z.number().int().min(0),
        })).min(1, "至少需要新增一個規格").max(29, "最多可新增 29 個規格"),
      }))
      .mutation(({ input }) => service.convertProductToVariants({
        ...input,
        variants: input.variants.map(variant => ({ ...variant, barcode: variant.barcode || null })),
      })),
    update: protectedProcedure
      .input(productInput.partial().extend({ id: z.number().int().positive() }))
      .mutation(({ input }) => {
        const { id, ...values } = input;
        return service.updateProduct(id, {
          ...values,
          barcode: values.barcode === "" ? null : values.barcode,
          brand: values.brand === "" ? null : values.brand,
          categoryId: values.categoryId === 0 ? null : values.categoryId,
        });
      }),
    delete: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(({ input }) => service.deleteProduct(input.id)),
  }),

  inventory: router({
    overview: protectedProcedure.query(() => service.inventoryOverview()),
    adjust: protectedProcedure
      .input(
        z.object({
          productId: z.number().int().positive(),
          quantity: z.number().int().refine(value => value !== 0, "調整數量不可為 0"),
          type: z.enum(["adjustment", "damage"]),
          note: z.string().trim().max(500).optional(),
          staffId: z.number().int().positive().optional().nullable(),
        })
      )
      .mutation(({ input }) => service.adjustStock({ ...input, staffId: input.staffId ?? undefined })),
    movements: protectedProcedure
      .input(z.object({ productId: z.number().int().positive().optional(), limit: z.number().int().min(1).max(300).optional() }).optional())
      .query(({ input }) => service.listStockMovements(input ?? {})),
  }),

  customers: router({
    list: protectedProcedure
      .input(z.object({ search: z.string().optional(), tier: z.string().optional() }).optional())
      .query(({ input }) => service.listCustomers(input ?? {})),
    get: protectedProcedure.input(z.object({ id: z.number().int().positive() })).query(({ input }) => service.getCustomer(input.id)),
    create: protectedProcedure.input(customerInput).mutation(({ input }) =>
      service.createCustomer({ ...input, birthday: input.birthday || null, notes: input.notes || null })
    ),
    update: protectedProcedure
      .input(customerInput.partial().extend({ id: z.number().int().positive() }))
      .mutation(({ input }) => {
        const { id, ...values } = input;
        return service.updateCustomer(id, values);
      }),
    adjustPoints: protectedProcedure
      .input(z.object({ id: z.number().int().positive(), delta: z.number().int().refine(value => value !== 0, "點數調整不可為 0") }))
      .mutation(({ input }) => service.adjustCustomerPoints(input.id, input.delta)),
  }),

  suppliers: router({
    list: protectedProcedure.input(z.object({ search: z.string().optional() }).optional()).query(({ input }) =>
      service.listSuppliers(input?.search)
    ),
    create: protectedProcedure.input(supplierInput).mutation(({ input }) =>
      service.createSupplier({ ...input, active: input.active ?? true })
    ),
    update: protectedProcedure
      .input(supplierInput.partial().extend({ id: z.number().int().positive() }))
      .mutation(({ input }) => {
        const { id, ...values } = input;
        return service.updateSupplier(id, values);
      }),
  }),

  purchases: router({
    list: protectedProcedure
      .input(z.object({ status: z.string().optional(), search: z.string().optional() }).optional())
      .query(({ input }) => service.listPurchaseOrders(input ?? {})),
    get: protectedProcedure.input(z.object({ id: z.number().int().positive() })).query(({ input }) => service.getPurchaseOrder(input.id)),
    create: protectedProcedure
      .input(
        z.object({
          supplierId: z.number().int().positive(),
          expectedDate: z.string().max(10).optional(),
          notes: z.string().trim().max(1000).optional(),
          staffId: z.number().int().positive().optional().nullable(),
          items: z
            .array(
              z.object({
                productId: z.number().int().positive(),
                quantity: z.number().int().min(1),
                unitCost: z.number().int().min(0),
              })
            )
            .min(1, "採購單至少需要一項商品"),
        })
      )
      .mutation(({ input }) => service.createPurchaseOrder({ ...input, staffId: input.staffId ?? undefined })),
    receive: protectedProcedure
      .input(z.object({ id: z.number().int().positive(), staffId: z.number().int().positive().optional().nullable() }))
      .mutation(({ input }) => service.receivePurchaseOrder(input.id, input.staffId ?? undefined)),
    cancel: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(({ input }) =>
      service.cancelPurchaseOrder(input.id)
    ),
  }),

  preorders: router({
    list: protectedProcedure
      .input(z.object({
        status: z.enum(["all", "ordered", "arrived", "picked_up", "cancelled"]).optional(),
        search: z.string().max(120).optional(),
        page: z.number().int().min(0).max(100_000).optional(),
      }).optional())
      .query(({ input }) => service.listPreorders(input ?? {})),
    get: protectedProcedure.input(z.object({ id: z.number().int().positive() })).query(({ input }) => service.getPreorder(input.id)),
    create: protectedProcedure
      .input(z.object({
        customerName: z.string().trim().min(1, "請輸入客人姓名").max(80),
        customerPhone: z.string().trim().min(6, "請輸入有效聯絡電話").max(32),
        expectedDate: z.string().max(10).optional(),
        deposit: z.number().int().min(0).max(2_147_483_647),
        notes: z.string().trim().max(1000).optional(),
        staffId: z.number().int().positive().optional().nullable(),
        items: z.array(z.object({
          productId: z.number().int().positive(),
          quantity: z.number().int().min(1).max(1_000_000),
          unitPrice: z.number().int().min(0).max(2_147_483_647),
        })).min(1, "預購單至少需要一項商品"),
      }))
      .mutation(({ input }) => service.createPreorder({ ...input, staffId: input.staffId ?? undefined })),
    updateStatus: protectedProcedure
      .input(z.object({ id: z.number().int().positive(), status: z.enum(["arrived", "picked_up", "cancelled"]) }))
      .mutation(({ input }) => service.updatePreorderStatus(input.id, input.status)),
  }),

  shifts: router({
    current: protectedProcedure.query(() => service.getCurrentShift()),
    list: protectedProcedure.input(z.object({ limit: z.number().int().min(1).max(100).optional() }).optional()).query(({ input }) =>
      service.listShifts(input?.limit)
    ),
    open: protectedProcedure
      .input(
        z.object({
          staffId: z.number().int().positive().optional().nullable(),
          openingFloat: z.number().int().min(0),
          note: z.string().trim().max(500).optional(),
        })
      )
      .mutation(({ input }) => service.openShift({ ...input, staffId: input.staffId ?? undefined })),
    close: protectedProcedure
      .input(
        z.object({
          shiftId: z.number().int().positive(),
          actualCash: z.number().int().min(0),
          note: z.string().trim().max(500).optional(),
        })
      )
      .mutation(({ input }) => service.closeShift(input)),
  }),

  sales: router({
    list: protectedProcedure
      .input(
        z
          .object({
            search: z.string().optional(),
            start: z.string().optional(),
            end: z.string().optional(),
            paymentMethod: z.string().optional(),
            status: z.string().optional(),
            limit: z.number().int().min(1).max(200).optional(),
            offset: z.number().int().min(0).optional(),
          })
          .optional()
      )
      .query(({ input }) => service.listSales(input ?? {})),
    get: protectedProcedure.input(z.object({ id: z.number().int().positive() })).query(({ input }) => service.getSale(input.id)),
    checkout: protectedProcedure
      .input(
        z.object({
          items: z
            .array(
              z.object({
                productId: z.number().int().positive(),
                quantity: z.number().int().min(1),
                discountAmount: z.number().int().min(0).optional(),
              })
            )
            .default([]),
          exchangeDifferences: z.array(z.object({
            description: z.string().trim().min(1, "請填寫換入商品說明").max(120),
            amount: z.number().int().min(1, "補差額必須大於 0"),
          })).max(10).default([]),
          customerId: z.number().int().positive().optional().nullable(),
          staffId: z.number().int().positive().optional().nullable(),
          discountAmount: z.number().int().min(0).optional(),
          pointsToRedeem: z.number().int().min(0).optional(),
          paymentMethod,
          cashReceived: z.number().int().min(0).optional(),
          note: z.string().trim().max(1000).optional(),
        }).refine(input => input.items.length > 0 || input.exchangeDifferences.length > 0, { message: "購物車是空的", path: ["items"] })
      )
      .mutation(({ input }) => service.createSale(input)),
    return: protectedProcedure
      .input(
        z.object({
          saleId: z.number().int().positive(),
          items: z.array(z.object({
            saleItemId: z.number().int().positive(),
            quantity: z.number().int().min(0),
            restock: z.boolean().default(true),
          })),
          refundMethod,
          reason: z.string().trim().max(1000).optional(),
          staffId: z.number().int().positive().optional().nullable(),
        })
      )
      .mutation(({ input }) => service.createReturn({ ...input, staffId: input.staffId ?? undefined })),
    void: protectedProcedure
      .input(z.object({
        saleId: z.number().int().positive(),
        reason: z.string().trim().min(1, "請填寫作廢原因").max(1000),
        confirmUnpaid: z.literal(true),
        staffId: z.number().int().positive().optional().nullable(),
      }))
      .mutation(({ input }) => service.voidSale({ ...input, staffId: input.staffId ?? undefined })),
    deleteTest: protectedProcedure
      .input(z.object({
        saleId: z.number().int().positive(),
        reason: z.string().trim().min(1, "請填寫刪除原因").max(1000),
        confirmUnpaid: z.literal(true),
        staffId: z.number().int().positive().optional().nullable(),
      }))
      .mutation(({ input }) => service.deleteUnpaidSale({ ...input, staffId: input.staffId ?? undefined })),
  }),

  reports: router({
    get: protectedProcedure
      .input(z.object({ start: z.string().min(10).max(10), end: z.string().min(10).max(10) }))
      .query(({ input }) => service.getReports(input.start, input.end)),
  }),
});
