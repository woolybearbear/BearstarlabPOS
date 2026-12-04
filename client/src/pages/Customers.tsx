import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { CalendarDays, Coins, Crown, Gift, Phone, Plus, Search, Star, UserPlus, Users } from "lucide-react";
import { EmptyState, MetricCard, PageHeader, SectionCard, StatusBadge } from "@/components/pos/Shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/lib/trpc";
import type { CustomerRow } from "@/lib/api-types";
import { customerTier, formatDate, formatDateTime, formatMoney, formatNumber } from "@/lib/pos-utils";
import { cn } from "@/lib/utils";

const tierTabs = [
  { key: "all", label: "全部會員" },
  { key: "regular", label: "一般" },
  { key: "silver", label: "銀星" },
  { key: "gold", label: "金星" },
  { key: "diamond", label: "鑽星" },
];

const nextTier: Record<string, { at: number; name: string } | null> = {
  regular: { at: 3000, name: "銀星會員" },
  silver: { at: 8000, name: "金星會員" },
  gold: { at: 20000, name: "鑽星會員" },
  diamond: null,
};

type CustomerDraft = { name: string; phone: string; birthday: string; notes: string };
const emptyDraft: CustomerDraft = { name: "", phone: "", birthday: "", notes: "" };

function CustomerDialog({
  open,
  onOpenChange,
  customer,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer: CustomerRow | null;
}) {
  const utils = trpc.useUtils();
  const [draft, setDraft] = useState<CustomerDraft>(emptyDraft);

  useEffect(() => {
    if (!open) return;
    setDraft(customer ? { name: customer.name, phone: customer.phone, birthday: customer.birthday ?? "", notes: customer.notes ?? "" } : emptyDraft);
  }, [open, customer]);

  const createMutation = trpc.pos.customers.create.useMutation({
    onSuccess: () => {
      toast.success("會員已建立");
      onOpenChange(false);
      void utils.pos.customers.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const updateMutation = trpc.pos.customers.update.useMutation({
    onSuccess: () => {
      toast.success("會員資料已更新");
      onOpenChange(false);
      void utils.pos.customers.list.invalidate();
      if (customer) void utils.pos.customers.get.invalidate({ id: customer.id });
    },
    onError: error => toast.error(error.message),
  });

  function submit() {
    if (!draft.name.trim()) return toast.error("請輸入會員姓名");
    if (draft.phone.trim().length < 6) return toast.error("請輸入有效的手機號碼");
    if (customer) {
      updateMutation.mutate({ id: customer.id, ...draft, birthday: draft.birthday || null, notes: draft.notes || null });
    } else {
      createMutation.mutate({ ...draft, birthday: draft.birthday || null, notes: draft.notes || null });
    }
  }

  const pending = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-[26px] border-[#E8DDD0] bg-[#FFFDF8] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">{customer ? "編輯會員" : "認識一位新朋友"}</DialogTitle>
          <DialogDescription>留下聯絡方式與生日，下一次就能好好招呼。</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>姓名 *</Label>
              <Input value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} className="mt-1.5" placeholder="陳小滿" />
            </div>
            <div>
              <Label>手機 *</Label>
              <Input value={draft.phone} onChange={event => setDraft({ ...draft, phone: event.target.value })} className="mt-1.5 font-display" placeholder="0912-345-678" />
            </div>
            <div>
              <Label>生日</Label>
              <Input type="date" value={draft.birthday} onChange={event => setDraft({ ...draft, birthday: event.target.value })} className="mt-1.5" />
            </div>
            <div className="flex items-end">
              <div className="w-full rounded-xl bg-[#FBF8F2] px-3 py-2 text-[10px] leading-4 text-[#8B7765]">
                會員消費每滿 NT$100，自動累積 1 點。
              </div>
            </div>
            <div className="sm:col-span-2">
              <Label>備註</Label>
              <Textarea value={draft.notes} onChange={event => setDraft({ ...draft, notes: event.target.value })} className="mt-1.5 min-h-20" placeholder="例：喜歡無穀主食、有一隻布丁鼠…" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" className="rounded-full" onClick={() => onOpenChange(false)}>取消</Button>
            <Button onClick={submit} disabled={pending} className="rounded-full bg-[#5FA0BE] px-6">{pending ? "儲存中…" : customer ? "儲存變更" : "建立會員"}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CustomerDetail({ customerId, onClose, onEdit }: { customerId: number | null; onClose: () => void; onEdit: (customer: CustomerRow) => void }) {
  const utils = trpc.useUtils();
  const { data: customer, isLoading } = trpc.pos.customers.get.useQuery({ id: customerId ?? 0 }, { enabled: Boolean(customerId) });
  const [points, setPoints] = useState(0);

  const pointsMutation = trpc.pos.customers.adjustPoints.useMutation({
    onSuccess: result => {
      toast.success(`點數已更新為 ${result.points} 點`);
      setPoints(0);
      void utils.pos.customers.get.invalidate({ id: customerId ?? 0 });
      void utils.pos.customers.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  const tier = customer ? customerTier(customer.totalSpent) : null;
  const next = tier ? nextTier[tier.key] : null;

  return (
    <Sheet open={Boolean(customerId)} onOpenChange={open => !open && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto border-0 bg-[#FBF8F2] p-0 thin-scrollbar sm:max-w-md">
        <SheetTitle className="sr-only">會員資料</SheetTitle>
        {isLoading || !customer ? (
          <div className="space-y-4 p-6"><Skeleton className="h-32 rounded-2xl" /><Skeleton className="h-24 rounded-2xl" /><Skeleton className="h-48 rounded-2xl" /></div>
        ) : (
          <>
            <div className="bg-[#5FA0BE] px-6 pb-8 pt-7 text-[#FFFDF8]">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="grid size-14 place-items-center rounded-full bg-[#F2A8BC] font-serif text-xl font-bold text-[#5C4A3A]">{customer.name.slice(0, 2)}</div>
                  <div>
                    <div className="font-serif text-2xl font-bold">{customer.name}</div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-[#EAF4FA]"><Phone className="size-3" />{customer.phone}</div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className="rounded-full px-2.5 py-1 text-[10px] font-bold text-white" style={{ backgroundColor: tier?.color }}>{tier?.name}</span>
                  <button onClick={() => onEdit(customer)} className="text-[10px] font-semibold text-[#EAF4FA] underline-offset-4 hover:text-[#FFFDF8] hover:underline">編輯資料</button>
                </div>
              </div>
              <div className="mt-6 grid grid-cols-3 gap-3 border-t border-white/10 pt-5">
                <div><div className="font-display text-xl font-bold tabular-nums">{formatNumber(customer.points)}</div><div className="text-[9px] text-[#D8EBF5]">目前點數</div></div>
                <div><div className="font-display text-xl font-bold tabular-nums">{formatMoney(customer.totalSpent)}</div><div className="text-[9px] text-[#D8EBF5]">累積消費</div></div>
                <div><div className="font-display text-xl font-bold tabular-nums">{customer.visitCount}</div><div className="text-[9px] text-[#D8EBF5]">來店次數</div></div>
              </div>
            </div>

            <div className="space-y-4 p-5">
              {next && (
                <div className="rounded-2xl border border-[#E8DDD0] bg-[#FFFDF8] p-4">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#5C4A3A]">升級 {next.name}</span>
                    <span className="text-[#8B7765]">再 {formatMoney(Math.max(0, next.at - customer.totalSpent))}</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#F5EFE6]">
                    <div className="h-full rounded-full bg-[#F5C842]" style={{ width: `${Math.min(100, (customer.totalSpent / next.at) * 100)}%` }} />
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-[#E8DDD0] bg-[#FFFDF8] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#5C4A3A]"><CalendarDays className="size-4 text-[#B98226]" />會員資料</div>
                <div className="mt-3 space-y-2 text-[11px]">
                  <div className="flex justify-between"><span className="text-[#8B7765]">生日</span><span className="text-[#5C4A3A]">{customer.birthday || "未填寫"}</span></div>
                  <div className="flex justify-between"><span className="text-[#8B7765]">入會日期</span><span className="text-[#5C4A3A]">{formatDate(customer.createdAt)}</span></div>
                  <div className="flex justify-between"><span className="text-[#8B7765]">最近來店</span><span className="text-[#5C4A3A]">{customer.lastVisitAt ? formatDateTime(customer.lastVisitAt) : "尚未消費"}</span></div>
                </div>
                {customer.notes && <p className="mt-3 rounded-xl bg-[#FBF8F2] px-3 py-2 text-[10px] leading-5 text-[#7A6A5A]">{customer.notes}</p>}
              </div>

              <div className="rounded-2xl border border-[#E8DDD0] bg-[#FFFDF8] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#5C4A3A]"><Coins className="size-4 text-[#B98226]" />點數調整</div>
                <p className="mt-1 text-[10px] text-[#B0A090]">正數為補點，負數為扣點。折抵點數會在結帳時自動扣除。</p>
                <div className="mt-3 flex gap-2">
                  <Input type="number" value={points || ""} onChange={event => setPoints(Number(event.target.value) || 0)} placeholder="+ / -" className="h-9 w-24 font-display" />
                  <div className="flex flex-1 items-center rounded-md border border-input bg-[#FBF8F2] px-3 text-[10px] text-[#B0A090]">正數補點、負數扣點</div>
                  <Button size="sm" className="h-9 rounded-lg bg-[#5FA0BE]" disabled={!points || pointsMutation.isPending} onClick={() => pointsMutation.mutate({ id: customer.id, delta: points })}>套用</Button>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E8DDD0] bg-[#FFFDF8]">
                <div className="border-b border-[#F5EFE6] px-4 py-3 text-xs font-semibold text-[#5C4A3A]">最近消費</div>
                {customer.recentSales.length ? (
                  <div className="divide-y divide-[#F3EDE3] px-4">
                    {customer.recentSales.map(sale => (
                      <div key={sale.id} className="flex items-center gap-3 py-3">
                        <div className="grid size-8 place-items-center rounded-lg bg-[#F5EFE6]"><Gift className="size-3.5 text-[#8B7765]" /></div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-medium text-[#5C4A3A]">{sale.saleNo}</div>
                          <div className="mt-0.5 text-[9px] text-[#B0A090]">{formatDateTime(sale.createdAt)} · {sale.staffName}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-display text-xs font-bold tabular-nums">{formatMoney(sale.total)}</div>
                          <StatusBadge status={sale.status} className="mt-0.5 scale-90" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState compact title="還沒有消費紀錄" description="下一次結帳時，就會出現在這裡。" />
                )}
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

export default function Customers() {
  const [search, setSearch] = useState("");
  const [tier, setTier] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerRow | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);

  const { data: customers, isLoading } = trpc.pos.customers.list.useQuery({ search, tier: tier === "all" ? undefined : tier });

  const stats = useMemo(() => {
    const rows = customers ?? [];
    return {
      total: rows.length,
      points: rows.reduce((sum, customer) => sum + customer.points, 0),
      spend: rows.reduce((sum, customer) => sum + customer.totalSpent, 0),
      gold: rows.filter(customer => customer.totalSpent >= 8000).length,
    };
  }, [customers]);

  return (
    <div className="space-y-5 animate-rise">
      <PageHeader
        eyebrow="MEMBERS & FRIENDS"
        title="記得每一張熟客的臉"
        description="會員不只是折扣，而是下一次見面時，你還記得他家的毛孩喜歡什麼。"
        actions={
          <Button className="rounded-full bg-[#5FA0BE]" onClick={() => { setEditing(null); setDialogOpen(true); }}>
            <UserPlus className="size-4" />
            新增會員
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="會員總數" value={`${formatNumber(stats.total)} 人`} hint="目前篩選結果" icon={Users} tone="green" />
        <MetricCard label="累積消費" value={formatMoney(stats.spend)} hint="所有會員合計" icon={Coins} tone="gold" />
        <MetricCard label="待使用點數" value={`${formatNumber(stats.points)} 點`} hint="可於結帳折抵" icon={Gift} tone="rose" />
        <MetricCard label="金星以上" value={`${stats.gold} 人`} hint="累積消費滿 NT$8,000" icon={Crown} tone="blue" />
      </div>

      <SectionCard>
        <div className="flex flex-col gap-3 border-b border-[#F5EFE6] p-4 sm:p-5 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#B0A090]" />
            <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="搜尋會員姓名或手機…" className="h-10 rounded-xl bg-[#FBF8F2] pl-10" />
          </div>
          <div className="flex gap-1 overflow-x-auto rounded-full bg-[#F5EFE6] p-1 no-scrollbar">
            {tierTabs.map(item => (
              <button key={item.key} onClick={() => setTier(item.key)} className={cn("shrink-0 rounded-full px-3 py-1.5 text-[10px] font-semibold", tier === item.key ? "bg-[#FFFDF8] text-[#5FA0BE] shadow-sm" : "text-[#8B7765]")}>{item.label}</button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="h-40 rounded-2xl" />)}</div>
        ) : customers?.length ? (
          <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
            {customers.map(customer => {
              const customerTierInfo = customerTier(customer.totalSpent);
              return (
                <button key={customer.id} onClick={() => setDetailId(customer.id)} className="group rounded-[20px] border border-[#F5EFE6] bg-[#FFFDF8] p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[#E8DDD0] hover:shadow-[0_16px_30px_-26px_rgba(33,78,59,0.4)]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="grid size-11 place-items-center rounded-full bg-[#F2A8BC]/70 font-serif text-sm font-bold text-[#5C4A3A]">{customer.name.slice(0, 2)}</div>
                      <div>
                        <div className="text-sm font-bold text-[#5C4A3A]">{customer.name}</div>
                        <div className="mt-0.5 font-display text-[10px] text-[#B0A090]">{customer.phone}</div>
                      </div>
                    </div>
                    <span className="rounded-full px-2 py-1 text-[9px] font-bold text-white" style={{ backgroundColor: customerTierInfo.color }}>{customerTierInfo.name}</span>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#FBF8F2] px-3 py-2.5">
                    <div><div className="font-display text-sm font-bold tabular-nums text-[#5C4A3A]">{customer.points}</div><div className="text-[8px] text-[#B0A090]">點數</div></div>
                    <div><div className="font-display text-sm font-bold tabular-nums text-[#5C4A3A]">{customer.visitCount}</div><div className="text-[8px] text-[#B0A090]">來店</div></div>
                    <div><div className="font-display text-sm font-bold tabular-nums text-[#5C4A3A]">{formatMoney(customer.totalSpent)}</div><div className="text-[8px] text-[#B0A090]">消費</div></div>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="line-clamp-1 text-[10px] text-[#B0A090]">{customer.notes || "還沒有備註"}</span>
                    <span className="text-[10px] font-semibold text-[#5FA0BE] opacity-0 transition-opacity group-hover:opacity-100">查看 →</span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <EmptyState icon={Star} title="還沒有符合的會員" description="建立第一位會員，讓下一次見面更熟悉。" action={<Button className="rounded-full bg-[#5FA0BE]" onClick={() => { setEditing(null); setDialogOpen(true); }}><Plus className="size-4" />新增會員</Button>} />
        )}
      </SectionCard>

      <CustomerDialog open={dialogOpen} onOpenChange={setDialogOpen} customer={editing} />
      <CustomerDetail
        customerId={detailId}
        onClose={() => setDetailId(null)}
        onEdit={customer => {
          setDetailId(null);
          setEditing(customer);
          setDialogOpen(true);
        }}
      />
    </div>
  );
}
