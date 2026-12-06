import {Sheet,SheetContent,SheetHeader,SheetTitle} from '#components/ui/sheet';
import {Badge} from '#components/ui/badge';
import {useLocation} from 'react-router';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { useApiClient } from '@nocobase/app-client';
import { PageContainer } from '#components/page-container';
import { PageHeader } from '#components/page-header';
import { Button } from '#components/ui/button';
import { Input } from '#components/ui/input';
import { RefreshCw } from 'lucide-react';

type Item = {
  id: string;
  kind: string;
  label: string;
  unit_weight: number | null;
};
type Lot = {
  id: string;
  receipt: string;
  batch: string;
  grower: string;
  season: string;
  variety: string;
  grade: string;
  size: string;
  baskets: number;
  weight: number;
  reserved: number;
  keeper: string | null;
  loss: number;
};
type Order = {
  id: string;
  lot: string;
  customer: string;
  pack: string;
  units: number;
  unit_weight: number;
  allocated: number;
};
type Data = {
  catalog: Item[];
  lots: Lot[];
  orders: Order[];
  access: Record<string, boolean>;
};
const jin = (n: number) =>
  Number((n / 100).toFixed(2)).toLocaleString('zh-CN', {
    maximumFractionDigits: 2,
  });
const lotName = (l: Lot) =>
  [l.batch, l.variety, l.grade + '级', l.size + '号'].join(' · ');
const control = 'h-9 w-full rounded-md border bg-background px-2 text-sm';
function Field({ title, children }: { title: string; children: ReactNode }) {
  return (
    <label className='grid gap-1.5 text-sm'>
      {title}
      {children}
    </label>
  );
}
function Choice({
  name,
  choices,
  onChange,
}: {
  name: string;
  choices: { id: string; label: string }[];
  onChange?: (id: string) => void;
}) {
  return (
    <select
      required
      className={control}
      name={name}
      defaultValue=''
      onChange={(e) => onChange?.(e.target.value)}
    >
      <option value='' disabled>
        请选择
      </option>
      {choices.map((i) => (
        <option key={i.id} value={i.id}>
          {i.label}
        </option>
      ))}
    </select>
  );
}
function Table({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  const [size,setSize]=useState(20);
  const [num,setNum]=useState(1);
  const [search,setSearch]=useState('');
  const matched=rows.filter(row=>row.some(v=>(typeof v==='string'||typeof v==='number')&&String(v).toLowerCase().includes(search.trim().toLowerCase())));
  const pages=Math.max(1,Math.ceil(matched.length/size)), current=Math.min(pages,num);
  return (
    <div className='overflow-x-auto rounded-lg border'>
      <Input className="m-2 max-w-sm" aria-label="筛选列表" placeholder="搜索列表…" value={search} onChange={e=>{setSearch(e.target.value);setNum(1)}}/>
      <table className='w-full text-left text-sm'>
        <thead className='bg-muted'>
          <tr>
            {headers.map((h) => (
              <th className='whitespace-nowrap p-3' key={h}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matched.slice((current-1)*size,current*size).map((row, i) => (
            <tr className='border-t' key={i}>
              {row.map((v, j) => (
                <td className='whitespace-nowrap p-3' key={j}>
                  {v}
                </td>
              ))}
            </tr>
          ))}
          {!matched.length && (
            <tr>
              <td
                colSpan={headers.length}
                className='p-5 text-muted-foreground'
              >
                暂无记录
              </td>
            </tr>
          )}
        </tbody>
      </table><footer className="flex flex-wrap items-center justify-end gap-3 border-t p-2 text-sm">共 {matched.length} 条 <select aria-label="每页条数" value={size} onChange={e=>{setSize(Number(e.target.value));setNum(1)}}>{[20,50,100].map(n=><option value={n} key={n}>{n} 条/页</option>)}</select><Button variant="outline" disabled={current===1} onClick={()=>setNum(current-1)}>上一页</Button>{current} / {pages}<Button variant="outline" disabled={current===pages} onClick={()=>setNum(current+1)}>下一页</Button></footer>
    </div>
  );
}
function Num({
  name,
  weight = false,
  zero = false,
}: {
  name: string;
  weight?: boolean;
  zero?: boolean;
}) {
  return (
    <Input
      required
      name={name}
      type='number'
      min={zero ? 0 : weight ? 0.01 : 1}
      step={weight ? '0.01' : '1'}
      defaultValue={zero ? '0' : undefined}
    />
  );
}
const pages:Record<string,string>={'orders': '订单记录', 'allocate': '销售下单', 'confirm': '清点入库', 'queue': '车间订单', 'receive': '收果登记', 'receipts': '收果记录', 'stock': '原料库存', 'customer': '销售客户', 'grower': '交果主体', 'variety': '品种', 'category': '包材分类', 'pack': '包材档案'};
export default function Harvest(){const page=useLocation().pathname.split('/').filter(Boolean).pop()??'stock';return <Workspace key={page} page={page in pages?page:'stock'}/>;}
function Workspace({page}:{page:string}) {
  const api = useApiClient();
  const [data, setData] = useState<Data>();
  const tab = ['customer','grower','variety','category','pack'].includes(page)?'catalog':page==='queue'?'orders':page;
  const [open,setOpen]=useState(page==='receive'||page==='allocate');
  const [editing,setEditing]=useState<Order|null>(null);
  const [customerFilter,setCustomerFilter]=useState('');
  const [packFilter,setPackFilter]=useState('');
  const mode=page==='orders'?'allocate':page==='receipts'?'receive':tab;
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState([0]);
  const lineSeq = useRef(1);
  const kind=page;
  const [selectedLot, setSelectedLot] = useState('');
  const [pack, setPack] = useState('');
  const [units, setUnits] = useState('');
  const key = useRef(crypto.randomUUID());
  const sending = useRef(false);
  const revision = useRef(0);
  const reload = useCallback(async () => {
    const seq = ++revision.current;
    const r = await api.request<{ data: Data }>({ path: 'harvest' });
    if (seq === revision.current) setData(r.data);
  }, [api]);
  useEffect(() => {
    const refresh = () => {
      void reload().catch((e) => setError(String(e)));
    };
    refresh();
    const timer = setInterval(refresh, 5000);
    return () => {
      clearInterval(timer);
      revision.current++;
    };
  }, [reload]);
  const label = (id: string) =>
    data?.catalog.find((x) => x.id === id)?.label ?? id;
  const choices = (k: string) =>
    data?.catalog.filter((i) => i.kind === k) ?? [];
  const stock = data?.lots.filter((l) => l.keeper) ?? [];
  const pending = data?.lots.filter((l) => !l.keeper) ?? [];
  const picked = stock.find((l) => l.id === selectedLot);
  const perPack = data?.catalog.find((i) => i.id === pack)?.unit_weight ?? 0;
  async function save(path: string, body: object, form?: HTMLFormElement) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.request({
        path: 'harvest/' + path,
        method: 'POST',
        json: { ...body, id: key.current },
      });
      key.current = crypto.randomUUID();
      form?.reset();
      setLines([0]);

      setSelectedLot('');
      setUnits('');
      setPack('');
      setNotice('已保存');setOpen(false);setEditing(null);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      await reload().catch(() => {});
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget;
    const d = new FormData(f);
    const str = (k: string) => String(d.get(k) ?? '');
    const num = (k: string) => Number(str(k));
    const weight = (k: string) => Math.round(num(k) * 100);
    if(editing){void save('amend',{order:editing.id,previousUnits:editing.units,previousAllocated:editing.allocated,units:num('units'),allocated:weight('allocated')},f);return}
    if (mode === 'receive')
      void save(
        'receive',
        {
          batch: str('batch'),
          season: str('season'),
          variety: str('variety'),
          grower: str('grower'),
          loss: weight('loss'),
          lines: lines.map((i) => ({
            grade: str('grade' + i),
            size: str('size' + i),
            baskets: num('baskets' + i),
            weight: weight('weight' + i),
          })),
        },
        f,
      );
    if (mode === 'allocate')
      void save(
        'allocate',
        {
          lot: str('lot'),
          customer: str('customer'),
          pack: str('pack'),
          units: num('units'),
          allocated: weight('allocated'),
        },
        f,
      );
    if (mode === 'catalog')
      void save(
        'catalog',
        {
          kind,
          label: str('label'),
          unit_weight: kind === 'pack' ? weight('unit_weight') : null,
        },
        f,
      );
  }
  const sum = (key: 'weight' | 'reserved') =>
    stock.reduce((v, l) => v + l[key], 0);
  const permissions = data?.access ?? {};
  const canCatalog=permissions.catalog || permissions[{grower:'receive',variety:'receive',customer:'allocate',pack:'confirm',category:'confirm'}[kind]??''];

  return (
    <PageContainer>
      <PageHeader
        title={pages[page]}
        actions={
          <Button
            variant='outline'
            onClick={() => void reload().catch((e) => setError(String(e)))}
          >
            <RefreshCw />
            刷新
          </Button>
        }
      />
      {error && (
        <p role='alert' className='text-destructive'>
          {error}
        </p>
      )}
      {notice && <p role='status'>{notice}</p>}
      {!data ? (
        <p>正在读取作业数据…</p>
      ) : (
        <>
          {((tab==='receive'&&!permissions.receive)||(tab==='allocate'&&!permissions.allocate))&&<p>当前岗位只读。</p>}
          {(tab==='receipts'||tab==='receive')&&<Table headers={['批次','交果主体','品种','评级 / 号数','重量（斤）','入库状态']} rows={data.lots.map(l=>[l.batch,label(l.grower),l.variety,l.grade+' / '+l.size,jin(l.weight),l.keeper?'已入库':'待清点'])}/>}
          {tab === 'stock' && (
            <>
              <div className='grid gap-3 sm:grid-cols-3'>
                {[
                  ['在库', sum('weight')],
                  ['已分配', sum('reserved')],
                  ['可分配', sum('weight') - sum('reserved')],
                ].map(([k, v]) => (
                  <div className='rounded-lg border p-4' key={k}>
                    <div className='text-sm text-muted-foreground'>
                      {k}（斤）
                    </div>
                    <strong className='text-2xl'>{jin(Number(v))}</strong>
                  </div>
                ))}
              </div>
              <Table
                headers={[
                  '批次',
                  '交果主体',
                  '品种',
                  '评级 / 号数',
                  '胶筐数',
                  '在库（斤）',
                  '已分配（斤）',
                  '可分配（斤）',
                ]}
                rows={stock.map((l) => [
                  l.batch,
                  label(l.grower),
                  l.variety,
                  l.grade + ' / ' + l.size,
                  l.baskets,
                  jin(l.weight),
                  jin(l.reserved),
                  jin(l.weight - l.reserved),
                ])}
              />
            </>
          )}
          {tab === 'confirm' && (
            <Table
              headers={[
                '批次 / 品种',
                '种植主体',
                '分档清点',
                '扣损（斤）',
                '操作',
              ]}
              rows={[...new Set(pending.map((l) => l.receipt))].map((id) => {
                const group = pending.filter((l) => l.receipt === id);
                const l = group[0];
                return [
                  l.batch + ' / ' + l.variety,
                  label(l.grower),
                  <div>
                    {group.map((g) => (
                      <p key={g.id}>
                        {g.grade}级 {g.size}号 · {g.baskets}筐 · {jin(g.weight)}
                        斤
                      </p>
                    ))}
                  </div>,
                  jin(l.loss),
                  <Button
                    disabled={busy||!permissions.confirm}
                    onClick={() => void save('confirm', { receipt: id })}
                  >
                    清点确认入库
                  </Button>,
                ];
              })}
            />
          )}
          {(tab==='orders'||tab==='allocate')&&<div className="flex flex-wrap gap-2">{[['客户',choices('customer'),customerFilter,setCustomerFilter],['包材',choices('pack'),packFilter,setPackFilter]].map((_,i)=>{const opts=i?choices('pack'):choices('customer');return <select className="rounded border p-2" key={i} aria-label={i?'筛选包材':'筛选客户'} value={i?packFilter:customerFilter} onChange={e=>(i?setPackFilter:setCustomerFilter)(e.target.value)}><option value="">{i?'全部包材':'全部客户'}</option>{opts.map(c=><option value={c.id} key={c.id}>{c.label}</option>)}</select>})}</div>}
          {(tab==='orders'||tab==='allocate') && (
            <Table
              headers={[
                '订单标识',
                '客户',
                '原料批次及分档',
                '包材',
                '订购件数',
                '要求净重（斤）',
                '已分配原料（斤）','状态','操作',
              ]}
              rows={data.orders.filter(o=>(!customerFilter||customerFilter===o.customer)&&(!packFilter||packFilter===o.pack)).map((o) => [
                o.id.slice(0, 8),
                label(o.customer),
                stock.find((l) => l.id === o.lot)
                  ? lotName(stock.find((l) => l.id === o.lot)!)
                  : '—',
                label(o.pack),
                o.units,
                jin(o.units * o.unit_weight),
                jin(o.allocated),<Badge>已分配原料</Badge>,permissions.allocate&&page!=='queue'?<Button variant="outline" onClick={()=>{setEditing(o);setOpen(true)}}>编辑数量</Button>:'—',
              ])}
            />
          )}
          {tab === 'catalog' && (
            <Table
              headers={['档案类别', '名称', '每件装果（斤）']}
              rows={choices(kind).map((i) => [
                { grower: '交果主体', customer: '销售客户', pack: '包材', variety:'品种',category:'包材分类' }[
                  i.kind
                ],
                i.label,
                i.unit_weight ? jin(i.unit_weight) : '—',
              ])}
            />
          )}
          {((mode === 'receive' && permissions.receive) ||
            (mode === 'allocate' && permissions.allocate) ||
            (mode === 'catalog' && canCatalog)) && (
            <><Button className="self-start" onClick={()=>{setEditing(null);setOpen(true)}}>{mode==='allocate'?'新增订单':mode==='receive'?'新增收果记录':'新增档案'}</Button>
            <Sheet open={open} onOpenChange={v=>{if(!busy)setOpen(v)}}><SheetContent className="overflow-y-auto p-5 sm:max-w-3xl"><SheetHeader><SheetTitle>{editing?'编辑订单数量':mode==='allocate'?'新增订单':mode==='receive'?'新增收果记录':'新增档案'}</SheetTitle></SheetHeader>{error&&<p role="alert">{error}</p>}
            <form
              key={tab}
              onSubmit={submit}
              className='grid max-w-4xl gap-4 rounded-lg border p-5'
            >
              <div className='grid gap-4 sm:grid-cols-2'>
                {mode === 'receive' && (
                  <>
                    <Field title='交果主体'>
                      <Choice name='grower' choices={choices('grower')} />
                    </Field>
                    <Field title='产季'>
                      <Input name='season' required />
                    </Field>
                    <Field title='原料批次号'>
                      <Input name='batch' required />
                    </Field>
                    <Field title='品种'>
                      <Choice name='variety' choices={choices('variety').map(i=>({id:i.label,label:i.label}))}/>
                    </Field>
                    <Field title='本批初分拣扣损（斤）'>
                      <Num name='loss' weight zero />
                    </Field>
                  </>
                )}
                {editing&&<><Field title="订购件数"><Input required type="number" name="units" min="1" defaultValue={editing.units}/></Field><Field title="分配原料（斤）"><Input required type="number" name="allocated" min="0.01" step="0.01" defaultValue={editing.allocated/100}/></Field></>}
                {mode === 'allocate' && !editing && (
                  <>
                    <Field title='销售客户'>
                      <Choice name='customer' choices={choices('customer')} />
                    </Field>
                    <Field title='原料批次与分档'>
                      <Choice
                        name='lot'
                        choices={stock
                          .filter((l) => l.weight > l.reserved)
                          .map((l) => ({
                            id: l.id,
                            label:
                              lotName(l) +
                              ' · 可用' +
                              jin(l.weight - l.reserved) +
                              '斤',
                          }))}
                        onChange={setSelectedLot}
                      />
                    </Field>
                    <Field title='包材'>
                      <Choice
                        name='pack'
                        choices={choices('pack')}
                        onChange={setPack}
                      />
                    </Field>
                    <Field title='订购件数'>
                      <Input
                        name='units'
                        type='number'
                        min='1'
                        step='1'
                        required
                        value={units}
                        onChange={(e) => setUnits(e.target.value)}
                      />
                    </Field>
                    <Field title='分给本单的原料（斤）'>
                      <Num name='allocated' weight />
                    </Field>
                    <div className='self-end text-sm'>
                      要求净重 {jin(perPack * Number(units))} 斤
                      {picked &&
                        ' · 可分配 ' +
                          jin(picked.weight - picked.reserved) +
                          ' 斤'}
                    </div>
                  </>
                )}
                {mode === 'catalog' && (
                  <>
                    <Field title='档案名称'>
                      <Input name='label' required />
                    </Field>
                    {kind === 'pack' && (
                      <Field title='每件装果（斤）'>
                        <Num name='unit_weight' weight />
                      </Field>
                    )}
                  </>
                )}
              </div>
              {mode === 'receive' && (
                <>
                  {lines.map((i) => (
                    <div
                      key={i}
                      className='grid gap-2 border-t pt-3 sm:grid-cols-5'
                    >
                      <Field title='评级'>
                        <Input name={'grade' + i} required />
                      </Field>
                      <Field title='号数'>
                        <Input name={'size' + i} required />
                      </Field>
                      <Field title='胶筐数'>
                        <Num name={'baskets' + i} />
                      </Field>
                      <Field title='实称净重（斤）'>
                        <Num name={'weight' + i} weight />
                      </Field>
                      {lines.length > 1 && (
                        <Button
                          type='button'
                          variant='outline'
                          onClick={() => setLines(lines.filter((n) => n !== i))}
                        >
                          移除分档
                        </Button>
                      )}
                    </div>
                  ))}
                  <Button
                    type='button'
                    variant='outline'
                    onClick={() => setLines([...lines, lineSeq.current++])}
                  >
                    添加分档
                  </Button>
                </>
              )}
              <Button disabled={busy} type='submit'>
                {mode === 'receive'
                  ? '登记并提交清点'
                  : mode === 'allocate'
                    ? '提交订单并分配原料'
                    : '新增档案'}
              </Button>
            </form></SheetContent></Sheet></>
          )}
        </>
      )}
    </PageContainer>
  );
}
