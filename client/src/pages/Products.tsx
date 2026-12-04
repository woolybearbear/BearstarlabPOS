import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Archive, Boxes, Layers3, Package, PackagePlus, Pencil, Plus, Search, Tag, Trash2 } from "lucide-react";
import { PageHeader, SectionCard, StockBadge, MetricCard, EmptyState } from "@/components/pos/Shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/lib/trpc";
import type { CategoryRow, ProductRow } from "@/lib/api-types";
import { formatMoney, formatNumber } from "@/lib/pos-utils";
import { cn } from "@/lib/utils";

type ProductDraft = {
  name: string;
  sku: string;
  barcode: string;
  categoryId: number | null;
  price: number;
  cost: number;
  stock: number;
  safetyStock: number;
  unit: string;
  emoji: string;
  description: string;
  active: boolean;
};

const emptyDraft: ProductDraft = {
  name: "",
  sku: "",
  barcode: "",
  categoryId: null,
  price: 0,
  cost: 0,
  stock: 0,
  safetyStock: 5,
  unit: "個",
  emoji: "🐹",
  description: "",
  active: true,
};

const emojiChoices = ["🐹", "🌾", "🌱", "🧻", "🏠", "💧", "🍓", "🎃", "🪵", "🎡", "🧺", "🛁"];

function ProductDialog({
  open,
  onOpenChange,
  product,
  categories,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: ProductRow | null;
  categories: CategoryRow[];
}) {
  const utils = trpc.useUtils();
  const [draft, setDraft] = useState<ProductDraft>(emptyDraft);

  useEffect(() => {
    if (!open) return;
    setDraft(
      product
        ? {
            name: product.name,
            sku: product.sku,
            barcode: product.barcode ?? "",
            categoryId: product.categoryId,
            price: product.price,
            cost: product.cost,
            stock: product.stock,
            safetyStock: product.safetyStock,
            unit: product.unit,
            emoji: product.emoji,
            description: product.description ?? "",
            active: product.active,
          }
        : emptyDraft
    );
  }, [open, product]);

  const createMutation = trpc.pos.products.create.useMutation({
    onSuccess: () => {
      toast.success("商品已建立");
      onOpenChange(false);
      void utils.pos.products.list.invalidate();
      void utils.pos.categories.list.invalidate();
      void utils.pos.dashboard.get.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const updateMutation = trpc.pos.products.update.useMutation({
    onSuccess: () => {
      toast.success("商品已更新");
      onOpenChange(false);
      void utils.pos.products.list.invalidate();
      void utils.pos.dashboard.get.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  function submit() {
    if (!draft.name.trim()) return toast.error("請輸入商品名稱");
    if (!draft.sku.trim()) return toast.error("請輸入 SKU");
    if (draft.price < 0 || draft.cost < 0) return toast.error("售價與成本不可為負數");
    if (draft.price < draft.cost) toast.warning("售價低於成本，請再確認一次");
    if (product) {
      updateMutation.mutate({
        id: product.id,
        name: draft.name,
        sku: draft.sku,
        barcode: draft.barcode || null,
        categoryId: draft.categoryId,
        price: draft.price,
        cost: draft.cost,
        safetyStock: draft.safetyStock,
        unit: draft.unit,
        emoji: draft.emoji,
        description: draft.description,
        active: draft.active,
      });
    } else {
      createMutation.mutate({
        ...draft,
        barcode: draft.barcode || null,
        categoryId: draft.categoryId,
        description: draft.description,
        active: true,
      });
    }
  }

  const pending = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-[26px] border-[#E9E0D3] bg-[#FFFDF8] p-0 sm:max-w-2xl thin-scrollbar">
        <DialogHeader className="border-b border-[#EEE6DA] px-6 pb-4 pt-6">
          <DialogTitle className="font-serif text-2xl text-[#2B3D34]">{product ? "編輯商品" : "新增商品"}</DialogTitle>
          <DialogDescription>{product ? "調整售價、分類或上架狀態。" : "把店裡的新好物放進系統，開始被看見。"}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 px-6 py-5">
          <div className="flex items-start gap-4">
            <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-[#F7F1E7] text-3xl">{draft.emoji}</div>
            <div className="flex-1">
              <Label className="text-[11px] text-[#7B7164]">商品圖示</Label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {emojiChoices.map(emoji => (
                  <button key={emoji} onClick={() => setDraft({ ...draft, emoji })} className={cn("grid size-8 place-items-center rounded-lg text-lg transition-colors", draft.emoji === emoji ? "bg-[#214E3B]" : "bg-[#F3EEE5] hover:bg-[#E8E0D4]")}>{emoji}</button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label>商品名稱 *</Label>
              <Input value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} className="mt-1.5" placeholder="例：天然紙棉墊材 1kg" />
            </div>
            <div>
              <Label>SKU *</Label>
              <Input value={draft.sku} onChange={event => setDraft({ ...draft, sku: event.target.value })} className="mt-1.5 font-display" placeholder="HS-BD-001" />
            </div>
            <div>
              <Label>條碼</Label>
              <Input value={draft.barcode} onChange={event => setDraft({ ...draft, barcode: event.target.value })} className="mt-1.5 font-display" placeholder="4712001000059" />
            </div>
            <div>
              <Label>分類</Label>
              <select
                value={draft.categoryId ?? ""}
                onChange={event => setDraft({ ...draft, categoryId: event.target.value ? Number(event.target.value) : null })}
                className="mt-1.5 flex h-10 w-full rounded-md border border-input bg-white px-3 text-sm outline-none focus:border-[#214E3B]"
              >
                <option value="">未分類</option>
                {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </div>
            <div>
              <Label>單位</Label>
              <Input value={draft.unit} onChange={event => setDraft({ ...draft, unit: event.target.value })} className="mt-1.5" placeholder="包 / 個 / 罐" />
            </div>
            <div>
              <Label>售價（NT$）*</Label>
              <Input type="number" min={0} value={draft.price || ""} onChange={event => setDraft({ ...draft, price: Number(event.target.value) || 0 })} className="mt-1.5 font-display" />
            </div>
            <div>
              <Label>進貨成本（NT$）*</Label>
              <Input type="number" min={0} value={draft.cost || ""} onChange={event => setDraft({ ...draft, cost: Number(event.target.value) || 0 })} className="mt-1.5 font-display" />
            </div>
            <div>
              <Label>{product ? "目前庫存（請至庫存頁調整）" : "初始庫存"}</Label>
              <Input type="number" min={0} value={draft.stock || ""} disabled={Boolean(product)} onChange={event => setDraft({ ...draft, stock: Number(event.target.value) || 0 })} className="mt-1.5 font-display disabled:bg-[#F3EEE5]" />
            </div>
            <div>
              <Label>安全庫存</Label>
              <Input type="number" min={0} value={draft.safetyStock || ""} onChange={event => setDraft({ ...draft, safetyStock: Number(event.target.value) || 0 })} className="mt-1.5 font-display" />
            </div>
            <div className="sm:col-span-2">
              <Label>商品說明</Label>
              <Textarea value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} className="mt-1.5 min-h-20" placeholder="材質、適用對象、使用方式…" />
            </div>
            {product && (
              <label className="flex items-center gap-2 text-sm text-[#4E5B54] sm:col-span-2">
                <input type="checkbox" checked={draft.active} onChange={event => setDraft({ ...draft, active: event.target.checked })} className="size-4 accent-[#214E3B]" />
                在收銀台顯示這項商品
              </label>
            )}
          </div>
          {draft.price > 0 && (
            <div className="rounded-xl bg-[#FBF7F0] px-3 py-2 text-[11px] text-[#7B7164]">
              預估毛利率 <span className="font-display font-bold text-[#214E3B]">{Math.round(((draft.price - draft.cost) / draft.price) * 100)}%</span>
              <span className="ml-2 text-[#B0A595]">每件毛利 {formatMoney(draft.price - draft.cost)}</span>
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-[#EEE6DA] px-6 py-4">
          <Button variant="outline" className="rounded-full border-[#DED3C3]" onClick={() => onOpenChange(false)}>取消</Button>
          <Button onClick={submit} disabled={pending} className="rounded-full bg-[#214E3B] px-6">{pending ? "儲存中…" : product ? "儲存變更" : "建立商品"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CategoryDialog({ open, onOpenChange, categories }: { open: boolean; onOpenChange: (open: boolean) => void; categories: CategoryRow[] }) {
  const utils = trpc.useUtils();
  const [name, setName] = useState("");
  const [color, setColor] = useState("#214E3B");
  const createMutation = trpc.pos.categories.create.useMutation({
    onSuccess: () => {
      setName("");
      void utils.pos.categories.list.invalidate();
      toast.success("分類已新增");
    },
    onError: error => toast.error(error.message),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-[26px] border-[#E9E0D3] bg-[#FFFDF8] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">商品分類</DialogTitle>
          <DialogDescription>讓商品在收銀台上更容易被找到。</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {categories.map(category => (
            <div key={category.id} className="flex items-center gap-3 rounded-xl border border-[#EEE6DA] px-3 py-2.5">
              <span className="size-3 rounded-full" style={{ backgroundColor: category.color }} />
              <span className="flex-1 text-xs font-medium text-[#3B4A43]">{category.name}</span>
              <span className="text-[10px] text-[#A79C8D]">{category.productCount} 項</span>
            </div>
          ))}
        </div>
        <div className="rounded-xl bg-[#FBF7F0] p-3">
          <Label className="text-[11px] text-[#7B7164]">新增分類</Label>
          <div className="mt-2 flex gap-2">
            <input type="color" value={color} onChange={event => setColor(event.target.value)} className="size-9 rounded-lg border-0 bg-transparent p-0" />
            <Input value={name} onChange={event => setName(event.target.value)} placeholder="分類名稱" className="h-9 flex-1 bg-white" />
            <Button size="sm" className="h-9 rounded-lg bg-[#214E3B]" disabled={!name.trim() || createMutation.isPending} onClick={() => createMutation.mutate({ name, color })}>新增</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Products() {
  const utils = trpc.useUtils();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"active" | "inactive" | "all">("active");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [lowStock, setLowStock] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [deleting, setDeleting] = useState<ProductRow | null>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);

  const { data: products, isLoading } = trpc.pos.products.list.useQuery({
    search,
    status,
    categoryId: categoryId ?? undefined,
    lowStock: lowStock || undefined,
  });
  const { data: categories } = trpc.pos.categories.list.useQuery();

  const deleteMutation = trpc.pos.products.delete.useMutation({
    onSuccess: result => {
      toast.success(result.archived ? "商品已有交易紀錄，已改為下架" : "商品已刪除");
      setDeleting(null);
      void utils.pos.products.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  const stats = useMemo(() => {
    const rows = products ?? [];
    return {
      count: rows.length,
      low: rows.filter(product => product.stock > 0 && product.stock <= product.safetyStock).length,
      out: rows.filter(product => product.stock <= 0).length,
      value: rows.reduce((sum, product) => sum + product.stock * product.cost, 0),
    };
  }, [products]);

  return (
    <div className="space-y-5 animate-rise">
      <PageHeader
        eyebrow="PRODUCT CATALOG"
        title="店裡的好東西"
        description="從主食到躲避屋，把每一項商品的價格、成本與庫存放在同一個地方。"
        actions={
          <>
            <Button variant="outline" className="rounded-full border-[#DED3C3] bg-[#FFFDF8]" onClick={() => setCategoryOpen(true)}>
              <Layers3 className="size-4" />
              分類管理
            </Button>
            <Button className="rounded-full bg-[#214E3B]" onClick={() => { setEditing(null); setDialogOpen(true); }}>
              <PackagePlus className="size-4" />
              新增商品
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="商品品項" value={`${formatNumber(stats.count)} 項`} hint="符合目前篩選" icon={Package} tone="green" />
        <MetricCard label="低庫存" value={`${stats.low} 項`} hint={`${stats.out} 項已缺貨`} icon={AlertTriangle} tone={stats.low > 0 ? "rose" : "green"} />
        <MetricCard label="庫存成本" value={formatMoney(stats.value)} hint="以進貨成本估算" icon={Archive} tone="blue" />
        <MetricCard label="商品分類" value={`${categories?.length ?? 0} 類`} hint="在收銀台快速篩選" icon={Tag} tone="gold" />
      </div>

      <SectionCard>
        <div className="flex flex-col gap-3 border-b border-[#F0E9DE] p-4 sm:p-5 xl:flex-row xl:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#A79C8D]" />
            <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="搜尋商品、SKU 或條碼…" className="h-10 rounded-xl bg-[#FBF7F0] pl-10" />
          </div>
          <div className="flex flex-wrap gap-2">
            {(["active", "inactive", "all"] as const).map(value => (
              <button key={value} onClick={() => setStatus(value)} className={cn("rounded-full px-3.5 py-1.5 text-[11px] font-semibold", status === value ? "bg-[#214E3B] text-[#FFF8EC]" : "bg-[#F3EEE5] text-[#7B7164]")}>
                {value === "active" ? "上架中" : value === "inactive" ? "已下架" : "全部"}
              </button>
            ))}
            <button onClick={() => setLowStock(value => !value)} className={cn("rounded-full px-3.5 py-1.5 text-[11px] font-semibold", lowStock ? "bg-[#F8E5DF] text-[#B65749]" : "bg-[#F3EEE5] text-[#7B7164]")}>
              只看低庫存
            </button>
          </div>
        </div>
        <div className="flex gap-2 overflow-x-auto px-4 py-3 no-scrollbar sm:px-5">
          <button onClick={() => setCategoryId(null)} className={cn("shrink-0 rounded-full px-3 py-1.5 text-[10px] font-semibold", !categoryId ? "bg-[#F2B84B] text-[#2D351F]" : "bg-[#F3EEE5] text-[#7B7164]")}>全部分類</button>
          {categories?.map(category => (
            <button key={category.id} onClick={() => setCategoryId(categoryId === category.id ? null : category.id)} className={cn("shrink-0 rounded-full px-3 py-1.5 text-[10px] font-semibold", categoryId === category.id ? "bg-[#F2B84B] text-[#2D351F]" : "bg-[#F3EEE5] text-[#7B7164]")}>
              {category.name} <span className="ml-1 opacity-60">{category.productCount}</span>
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">{Array.from({ length: 5 }).map((_, index) => <Skeleton key={index} className="h-16 rounded-xl" />)}</div>
        ) : products?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-y border-[#F0E9DE] text-left text-[10px] uppercase tracking-wide text-[#A79C8D]">
                  <th className="px-5 py-3 font-medium">商品</th>
                  <th className="px-3 py-3 font-medium">分類</th>
                  <th className="px-3 py-3 text-right font-medium">售價</th>
                  <th className="px-3 py-3 text-right font-medium">成本</th>
                  <th className="px-3 py-3 text-right font-medium">毛利率</th>
                  <th className="px-3 py-3 text-center font-medium">庫存</th>
                  <th className="px-5 py-3 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {products.map(product => (
                  <tr key={product.id} className="border-b border-[#F3EDE3] transition-colors hover:bg-[#FBF7F0]/60">
                    <td className="min-w-[220px] px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="grid size-10 place-items-center rounded-xl bg-[#F7F1E7] text-lg">{product.emoji}</div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="max-w-[260px] truncate text-xs font-semibold text-[#3B4A43]">{product.name}</span>
                            {!product.active && <span className="rounded-full bg-[#F3EEE5] px-1.5 py-0.5 text-[8px] text-[#8A8073]">已下架</span>}
                          </div>
                          <div
                            className="mt-0.5 max-w-[180px] truncate whitespace-nowrap font-display text-[9px] text-[#A79C8D]"
                            title={`${product.sku}${product.barcode ? ` · ${product.barcode}` : ""}`}
                          >
                            {product.sku}{product.barcode ? ` · ${product.barcode}` : ""}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3"><span className="rounded-full px-2 py-1 text-[10px] font-medium" style={{ backgroundColor: `${product.categoryColor}18`, color: product.categoryColor }}>{product.categoryName}</span></td>
                    <td className="px-3 py-3 text-right font-display text-xs font-semibold tabular-nums">{formatMoney(product.price)}</td>
                    <td className="px-3 py-3 text-right font-display text-xs tabular-nums text-[#8A8073]">{formatMoney(product.cost)}</td>
                    <td className="px-3 py-3 text-right"><span className={cn("font-display text-xs font-semibold tabular-nums", product.margin >= 40 ? "text-[#2C6044]" : "text-[#986A1E]")}>{product.margin}%</span></td>
                    <td className="px-3 py-3 text-center"><StockBadge stock={product.stock} safetyStock={product.safetyStock} unit={product.unit} /></td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => { setEditing(product); setDialogOpen(true); }} className="grid size-8 place-items-center rounded-full text-[#8A8073] hover:bg-[#F3EEE5] hover:text-[#214E3B]" aria-label="編輯"><Pencil className="size-3.5" /></button>
                        <button onClick={() => setDeleting(product)} className="grid size-8 place-items-center rounded-full text-[#B0A595] hover:bg-[#F9E7E2] hover:text-[#B65749]" aria-label="刪除"><Trash2 className="size-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="還沒有符合的商品" description="換個篩選條件，或建立第一項商品。" action={<Button className="rounded-full bg-[#214E3B]" onClick={() => { setEditing(null); setDialogOpen(true); }}><Plus className="size-4" />新增商品</Button>} />
        )}
      </SectionCard>

      <ProductDialog open={dialogOpen} onOpenChange={setDialogOpen} product={editing} categories={categories ?? []} />
      <CategoryDialog open={categoryOpen} onOpenChange={setCategoryOpen} categories={categories ?? []} />

      <AlertDialog open={Boolean(deleting)} onOpenChange={open => !open && setDeleting(null)}>
        <AlertDialogContent className="rounded-[24px] border-[#E9E0D3] bg-[#FFFDF8]">
          <AlertDialogHeader>
            <AlertDialogTitle>確定要刪除「{deleting?.name}」嗎？</AlertDialogTitle>
            <AlertDialogDescription>若商品已有交易或採購紀錄，系統會保留歷史資料並將商品改為下架，不會直接刪除。</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">先不刪</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleting && deleteMutation.mutate({ id: deleting.id })} className="rounded-full bg-[#B65749] hover:bg-[#A34C40]">確認刪除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
