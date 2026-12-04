import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, ClipboardList, Eye, PackageCheck, Plus, Search, Trash2, Truck, XCircle } from "lucide-react";
import { EmptyState, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/pos/Shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/lib/trpc";
import type { PurchaseRow, SupplierRow } from "@/lib/api-types";
import { formatDate, formatDateTime, formatMoney, statusLabels } from "@/lib/pos-utils";
import { cn } from "@/lib/utils";

type DraftItem = { productId: number | null; quantity: number; unitCost: number };

function CreatePurchaseDialog({
  open,
  onOpenChange,
  suppliers,
  products,
  staff,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  suppliers: SupplierRow[];
  products: { id: number; name: string; variantName?: string | null; cost: number; sku: string }[];
  staff: { id: number; name: string }[];
}) {
  const utils = trpc.useUtils();
  const [supplierId, setSupplierId] = useState<number | null>(null);
  const [expectedDate, setExpectedDate] = useState("");
  const [notes, setNotes] = useState("");
  const [staffId, setStaffId] = useState<number | null>(staff[0]?.id ?? null);
  const [items, setItems] = useState<DraftItem[]>([{ productId: null, quantity: 1, unitCost: 0 }]);

  useEffect(() => {
    if (!open) return;
    setSupplierId(suppliers.find(item => item.active)?.id ?? null);
    setExpectedDate("");
    setNotes("");
    setStaffId(staff[0]?.id ?? null);
    setItems([{ productId: null, quantity: 1, unitCost: 0 }]);
  }, [open, suppliers, staff]);

  const createMutation = trpc.pos.purchases.create.useMutation({
    onSuccess: result => {
      toast.success(`採購單 ${result.orderNo} 已建立`);
      onOpenChange(false);
      void utils.pos.purchases.list.invalidate();
      void utils.pos.suppliers.list.invalidate();
      void utils.pos.dashboard.get.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  function updateItem(index: number, patch: Partial<DraftItem>) {
    setItems(current => current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
  }

  function chooseProduct(index: number, productId: number) {
    const product = products.find(item => item.id === productId);
    updateItem(index, { productId, unitCost: product?.cost ?? 0 });
  }

  const total = items.reduce((sum, item) => sum + item.quantity * item.unitCost, 0);
  const validItems = items.filter(item => item.productId && item.quantity > 0);

  function submit() {
    if (!supplierId) return toast.error("請選擇供應商");
    if (!validItems.length) return toast.error("請至少加入一項商品");
    if (validItems.some(item => item.unitCost < 0)) return toast.error("進貨成本不可為負數");
    createMutation.mutate({
      supplierId,
      expectedDate: expectedDate || undefined,
      notes: notes || undefined,
      staffId,
      items: validItems.map(item => ({ productId: item.productId!, quantity: item.quantity, unitCost: item.unitCost })),
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-[26px] border-[#E8DDD0] bg-[#FFFDF8] p-0 sm:max-w-2xl thin-scrollbar">
        <DialogHeader className="border-b border-[#F5EFE6] px-6 pb-4 pt-6">
          <DialogTitle className="font-serif text-2xl">建立採購單</DialogTitle>
          <DialogDescription>把需要補的商品放進來，收貨時會自動增加庫存。</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 px-6 py-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>供應商 *</Label>
              <select value={supplierId ?? ""} onChange={event => setSupplierId(event.target.value ? Number(event.target.value) : null)} className="mt-1.5 flex h-10 w-full rounded-md border border-input bg-white px-3 text-sm">
                <option value="">選擇供應商</option>
                {suppliers.filter(item => item.active).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </div>
            <div>
              <Label>預計到貨日</Label>
              <Input type="date" value={expectedDate} onChange={event => setExpectedDate(event.target.value)} className="mt-1.5" />
            </div>
            <div>
              <Label>建立人</Label>
              <select value={staffId ?? ""} onChange={event => setStaffId(event.target.value ? Number(event.target.value) : null)} className="mt-1.5 flex h-10 w-full rounded-md border border-input bg-white px-3 text-sm">
                <option value="">未指定</option>
                {staff.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </div>
            <div>
              <Label>備註</Label>
              <Input value={notes} onChange={event => setNotes(event.target.value)} className="mt-1.5" placeholder="配送提醒、付款方式…" />
            </div>
          </div>

          <div className="rounded-2xl border border-[#F5EFE6]">
            <div className="flex items-center justify-between border-b border-[#F5EFE6] px-4 py-3">
              <span className="text-xs font-semibold text-[#5C4A3A]">採購商品</span>
              <Button size="sm" variant="outline" className="h-7 rounded-full text-[10px]" onClick={() => setItems(current => [...current, { productId: null, quantity: 1, unitCost: 0 }])}><Plus className="size-3" />加入品項</Button>
            </div>
            <div className="space-y-2 p-3">
              {items.map((item, index) => (
                <div key={index} className="grid grid-cols-[1fr_70px_90px_30px] items-center gap-2">
                  <select value={item.productId ?? ""} onChange={event => chooseProduct(index, Number(event.target.value))} className="h-9 min-w-0 rounded-lg border border-[#E8DDD0] bg-white px-2 text-[11px]">
                    <option value="">選擇商品</option>
                    {products.map(product => <option key={product.id} value={product.id}>{product.name}{product.variantName ? ` · ${product.variantName}` : ""} · {product.sku}</option>)}
                  </select>
                  <Input type="number" min={1} value={item.quantity || ""} onChange={event => updateItem(index, { quantity: Number(event.target.value) || 0 })} className="h-9 text-center font-display text-xs" placeholder="數量" />
                  <Input type="number" min={0} value={item.unitCost || ""} onChange={event => updateItem(index, { unitCost: Number(event.target.value) || 0 })} className="h-9 text-right font-display text-xs" placeholder="成本" />
                  <button onClick={() => setItems(current => current.length > 1 ? current.filter((_, itemIndex) => itemIndex !== index) : current)} className="grid size-8 place-items-center rounded-full text-[#B0A090] hover:bg-[#F9E7E2] hover:text-[#B65749]"><Trash2 className="size-3.5" /></button>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-[#F5EFE6] bg-[#FBF8F2] px-4 py-3">
              <span className="text-[10px] text-[#8B7765]">共 {validItems.length} 項商品</span>
              <span className="font-display text-sm font-bold tabular-nums text-[#5FA0BE]">採購總額 {formatMoney(total)}</span>
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-[#F5EFE6] px-6 py-4">
          <Button variant="outline" className="rounded-full" onClick={() => onOpenChange(false)}>取消</Button>
          <Button onClick={submit} disabled={createMutation.isPending} className="rounded-full bg-[#5FA0BE] px-6">{createMutation.isPending ? "建立中…" : "建立採購單"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PurchaseDetail({
  order,
  onClose,
  staffId,
}: {
  order: PurchaseRow | null;
  onClose: () => void;
  staffId: number | null;
}) {
  const utils = trpc.useUtils();
  const [confirmReceive, setConfirmReceive] = useState(false);
  const receiveMutation = trpc.pos.purchases.receive.useMutation({
    onSuccess: () => {
      toast.success("採購單已收貨，庫存同步增加");
      setConfirmReceive(false);
      onClose();
      void utils.pos.purchases.list.invalidate();
      void utils.pos.inventory.overview.invalidate();
      void utils.pos.inventory.movements.invalidate();
      void utils.pos.products.list.invalidate();
      void utils.pos.suppliers.list.invalidate();
      void utils.pos.dashboard.get.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const cancelMutation = trpc.pos.purchases.cancel.useMutation({
    onSuccess: () => {
      toast.success("採購單已取消");
      onClose();
      void utils.pos.purchases.list.invalidate();
      void utils.pos.suppliers.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  return (
    <>
      <Dialog open={Boolean(order)} onOpenChange={open => !open && onClose()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-[26px] border-[#E8DDD0] bg-[#FFFDF8] p-0 sm:max-w-lg thin-scrollbar">
          {order && (
            <>
              <DialogHeader className="border-b border-[#F5EFE6] px-6 pb-4 pt-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <DialogTitle className="font-serif text-2xl">{order.orderNo}</DialogTitle>
                    <DialogDescription>{order.supplierName} · {formatDate(order.createdAt)} 建立</DialogDescription>
                  </div>
                  <StatusBadge status={order.status} />
                </div>
              </DialogHeader>
              <div className="space-y-4 px-6 py-5">
                <div className="grid grid-cols-2 gap-3 rounded-2xl bg-[#FBF8F2] p-4 text-[11px]">
                  <div><div className="text-[#B0A090]">採購總額</div><div className="mt-1 font-display text-xl font-bold tabular-nums text-[#5FA0BE]">{formatMoney(order.total)}</div></div>
                  <div><div className="text-[#B0A090]">預計到貨</div><div className="mt-1 font-medium text-[#5C4A3A]">{order.expectedDate || "未指定"}</div></div>
                  <div><div className="text-[#B0A090]">收貨時間</div><div className="mt-1 font-medium text-[#5C4A3A]">{order.receivedAt ? formatDateTime(order.receivedAt) : "尚未收貨"}</div></div>
                  <div><div className="text-[#B0A090]">供應商電話</div><div className="mt-1 font-medium text-[#5C4A3A]">{order.supplierPhone || "—"}</div></div>
                </div>

                <div className="rounded-2xl border border-[#F5EFE6]">
                  <div className="border-b border-[#F5EFE6] px-4 py-3 text-xs font-semibold text-[#5C4A3A]">商品明細</div>
                  <div className="divide-y divide-[#F3EDE3] px-4">
                    {order.items.map(item => (
                      <div key={item.id} className="flex items-center gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[11px] font-medium text-[#5C4A3A]">{item.productName}</div>
                          <div className="mt-0.5 text-[9px] text-[#B0A090]">{formatMoney(item.unitCost)} × {item.quantity}</div>
                        </div>
                        <div className="font-display text-xs font-semibold tabular-nums">{formatMoney(item.total)}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {order.notes && <p className="rounded-xl bg-[#FBF8F2] px-3 py-2 text-[10px] leading-5 text-[#7A6A5A]">{order.notes}</p>}

                <div className="flex flex-wrap justify-end gap-2">
                  {order.status === "ordered" || order.status === "draft" ? (
                    <>
                      <Button variant="outline" className="rounded-full border-[#EBCFC8] text-[#B65749]" onClick={() => cancelMutation.mutate({ id: order.id })} disabled={cancelMutation.isPending}>
                        <XCircle className="size-4" />取消採購
                      </Button>
                      <Button className="rounded-full bg-[#5FA0BE]" onClick={() => setConfirmReceive(true)}>
                        <PackageCheck className="size-4" />確認收貨
                      </Button>
                    </>
                  ) : (
                    <Button variant="outline" className="rounded-full" onClick={onClose}>關閉</Button>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmReceive} onOpenChange={setConfirmReceive}>
        <AlertDialogContent className="rounded-[24px] border-[#E8DDD0] bg-[#FFFDF8]">
          <AlertDialogHeader>
            <AlertDialogTitle>確認收到這批貨了嗎？</AlertDialogTitle>
            <AlertDialogDescription>收貨後，{order?.items.length ?? 0} 項商品的庫存會立即增加，且採購單無法再修改。</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">再檢查一下</AlertDialogCancel>
            <AlertDialogAction className="rounded-full bg-[#5FA0BE]" onClick={() => order && receiveMutation.mutate({ id: order.id, staffId })}>確認收貨</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export default function Purchases() {
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<PurchaseRow | null>(null);
  const [staffId, setStaffId] = useState<number | null>(null);

  const { data: orders, isLoading } = trpc.pos.purchases.list.useQuery({ status, search });
  const { data: suppliers } = trpc.pos.suppliers.list.useQuery({});
  const { data: products } = trpc.pos.products.list.useQuery({ status: "active" });
  const { data: staff } = trpc.pos.staff.list.useQuery({});

  useEffect(() => {
    if (!staffId && staff?.length) setStaffId(staff[0].id);
  }, [staff, staffId]);

  const stats = useMemo(() => {
    const rows = orders ?? [];
    return {
      pending: rows.filter(row => row.status === "ordered" || row.status === "draft").length,
      pendingTotal: rows.filter(row => row.status === "ordered" || row.status === "draft").reduce((sum, row) => sum + row.total, 0),
      received: rows.filter(row => row.status === "received").length,
      receivedTotal: rows.filter(row => row.status === "received").reduce((sum, row) => sum + row.total, 0),
    };
  }, [orders]);

  return (
    <div className="space-y-5 animate-rise">
      <PageHeader
        eyebrow="PURCHASE ORDERS"
        title="補貨是每天的小冒險"
        description="挑選商品、記下成本，等貨到了再一鍵入庫。每一次補貨，都讓貨架更完整。"
        actions={<Button className="rounded-full bg-[#5FA0BE]" onClick={() => setCreateOpen(true)}><Plus className="size-4" />建立採購單</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="待收貨" value={`${stats.pending} 張`} hint="等待供應商送達" icon={Truck} tone="gold" />
        <MetricCard label="待收貨金額" value={formatMoney(stats.pendingTotal)} hint="以採購成本計算" icon={ClipboardList} tone="blue" />
        <MetricCard label="已收貨" value={`${stats.received} 張`} hint="庫存已更新" icon={CheckCircle2} tone="green" />
        <MetricCard label="已收貨金額" value={formatMoney(stats.receivedTotal)} hint="目前篩選區間" icon={PackageCheck} tone="rose" />
      </div>

      <SectionCard>
        <div className="flex flex-col gap-3 border-b border-[#F5EFE6] p-4 sm:p-5 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#B0A090]" />
            <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="搜尋採購單號或供應商…" className="h-10 rounded-xl bg-[#FBF8F2] pl-10" />
          </div>
          <div className="flex gap-1 overflow-x-auto rounded-full bg-[#F5EFE6] p-1 no-scrollbar">
            {[
              ["all", "全部"],
              ["ordered", "待收貨"],
              ["received", "已收貨"],
              ["cancelled", "已取消"],
            ].map(([value, label]) => (
              <button key={value} onClick={() => setStatus(value)} className={cn("shrink-0 rounded-full px-3 py-1.5 text-[10px] font-semibold", status === value ? "bg-[#FFFDF8] text-[#5FA0BE] shadow-sm" : "text-[#8B7765]")}>{label}</button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">{Array.from({ length: 5 }).map((_, index) => <Skeleton key={index} className="h-20 rounded-xl" />)}</div>
        ) : orders?.length ? (
          <div className="divide-y divide-[#F3EDE3]">
            {orders.map(order => (
              <div key={order.id} className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-[#FBF8F2]/60 sm:flex-row sm:items-center sm:px-6">
                <div className="flex items-center gap-3 sm:w-[240px]">
                  <div className={cn("grid size-10 shrink-0 place-items-center rounded-xl", order.status === "received" ? "bg-[#EAF4FA] text-[#2C6044]" : order.status === "cancelled" ? "bg-[#F9E7E2] text-[#B65749]" : "bg-[#FBF1DD] text-[#986A1E]")}>
                    <ClipboardList className="size-4" />
                  </div>
                  <div>
                    <div className="font-display text-xs font-semibold text-[#5C4A3A]">{order.orderNo}</div>
                    <div className="mt-0.5 text-[10px] text-[#B0A090]">{formatDate(order.createdAt)}</div>
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#5C4A3A]">{order.supplierName}</div>
                  <div className="mt-0.5 text-[10px] text-[#B0A090]">{order.items.length} 項 · 預計 {order.expectedDate || "未指定"} 到貨</div>
                </div>
                <div className="flex items-center gap-3 sm:w-[180px] sm:justify-end">
                  <div className="text-right">
                    <div className="font-display text-sm font-bold tabular-nums text-[#5C4A3A]">{formatMoney(order.total)}</div>
                    <StatusBadge status={order.status} className="mt-1" />
                  </div>
                  <Button variant="outline" size="sm" className="h-8 rounded-full border-[#E8DDD0] text-[10px]" onClick={() => setDetail(order)}>
                    <Eye className="size-3.5" />查看
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon={ClipboardList} title="還沒有採購單" description="下一次補貨，就從建立採購單開始。" action={<Button className="rounded-full bg-[#5FA0BE]" onClick={() => setCreateOpen(true)}><Plus className="size-4" />建立採購單</Button>} />
        )}
      </SectionCard>

      <CreatePurchaseDialog open={createOpen} onOpenChange={setCreateOpen} suppliers={suppliers ?? []} products={(products ?? []).map(product => ({ id: product.id, name: product.name, variantName: product.variantName, cost: product.cost, sku: product.sku }))} staff={staff ?? []} />
      <PurchaseDetail order={detail} onClose={() => setDetail(null)} staffId={staffId} />
    </div>
  );
}
