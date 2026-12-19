"use client";

import { useEffect, useState } from "react";
import { api, send } from "@/lib/api-client";
import type { CardSlotProps } from "./contract";

type Listing = {
  id: string;
  product_id: string;
  title: string;
  description: string;
  price_cents: number | null;
  minimum_price_cents: number | null;
  effective_price_cents: number | null;
  external_category: string | null;
  external_attributes: Record<string, unknown> | null;
  selected_image_ids: string[];
  condition: string | null;
  local_state: string;
  marketplace_state: "draft" | "publication_pending" | "publication_failed" | "published" | "negotiation" | "sold" | "expired" | "archived";
  external_state: string | null;
  sync_state: string;
  external_id: string | null;
  external_url: string | null;
  last_sync: string | null;
  updated_at: string;
};
type Link = { card_id: string; listing: Listing | null };
type Product = {id:string;name:string;condition:string|null;asking_price_cents:number|null};
type ProductImage = {id:string;file_name:string;mime_type:string;size_bytes:number;created_at:string};
type MarketplaceHistory = {id:string;event_type:"state_transition"|"offer"|"negotiation_note"|"listing_updated";from_state:string|null;to_state:string|null;amount_cents:number|null;message:string;changes:Record<string,{before:unknown;after:unknown}>|null;created_at:string};
const stateOptions: Record<Listing["marketplace_state"], Array<{ value: Listing["marketplace_state"]; label: string }>> = {
  draft: [{ value: "publication_pending", label: "Solicitar publicação" }, { value: "archived", label: "Arquivar" }],
  publication_pending: [{ value: "published", label: "Publicado" }, { value: "publication_failed", label: "Falha na publicação" }, { value: "draft", label: "Voltar para rascunho" }],
  publication_failed: [{ value: "publication_pending", label: "Tentar novamente" }, { value: "draft", label: "Voltar para rascunho" }, { value: "archived", label: "Arquivar" }],
  published: [{ value: "negotiation", label: "Em negociação" }, { value: "sold", label: "Vendido" }, { value: "expired", label: "Expirado" }, { value: "archived", label: "Arquivar" }],
  negotiation: [{ value: "published", label: "Retomar publicação" }, { value: "sold", label: "Vendido" }, { value: "archived", label: "Arquivar" }],
  sold: [{ value: "archived", label: "Arquivar" }],
  expired: [{ value: "archived", label: "Arquivar" }],
  archived: [],
};

export function MarketplaceCardLink({ card, onChanged }: CardSlotProps) {
  const [listings, setListings] = useState<Listing[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [history, setHistory] = useState<MarketplaceHistory[]>([]);
  const [images, setImages] = useState<ProductImage[]>([]);
  const [edit, setEdit] = useState({title:"",description:"",price:"",minimum:"",effective:"",condition:"",category:"",attributes:"{}",selectedImages:[] as string[]});
  const [linked, setLinked] = useState<Listing | null>(null);
  const [selected, setSelected] = useState("");
  const [selectedProduct, setSelectedProduct] = useState("");
  const [negotiationKind, setNegotiationKind] = useState<"offer"|"negotiation_note">("negotiation_note");
  const [negotiationAmount, setNegotiationAmount] = useState("");
  const [negotiationMessage, setNegotiationMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const pending = Promise.all([api<Listing[]>("/marketplace-cards/listings"),api<Product[]>("/marketplace-cards/products"), api<Link>(`/cards/${card.id}/marketplace`)]);
    void pending.then(async ([available, localProducts, current]) => {
        if (!active) return;
        setListings(available);
        setProducts(localProducts);
        setLinked(current.listing);
        setSelected(current.listing?.id || "");
        setSelectedProduct(localProducts[0]?.id||"");
        const entries=current.listing?await api<MarketplaceHistory[]>(`/cards/${card.id}/marketplace/history`):[];
        const photos=current.listing?await api<ProductImage[]>(`/marketplace-cards/products/${current.listing.product_id}/images`):[];
        if(active){setHistory(entries);setImages(photos);if(current.listing)setEdit({title:current.listing.title,description:current.listing.description,price:current.listing.price_cents===null?"":(current.listing.price_cents/100).toFixed(2),minimum:current.listing.minimum_price_cents===null?"":(current.listing.minimum_price_cents/100).toFixed(2),effective:current.listing.effective_price_cents===null?"":(current.listing.effective_price_cents/100).toFixed(2),condition:current.listing.condition||"",category:current.listing.external_category||"",attributes:JSON.stringify(current.listing.external_attributes||{},null,2),selectedImages:current.listing.selected_image_ids||[]})}
      }).catch((reason) => { if (active) setError((reason as Error).message); });
    return () => { active = false; };
  }, [card.id]);

  async function link() {
    setBusy(true);
    try {
      const current = await send<Link>(`/cards/${card.id}/marketplace`, "PUT", { listing_id: selected });
      setLinked(current.listing);
      if(current.listing){const photos=await api<ProductImage[]>(`/marketplace-cards/products/${current.listing.product_id}/images`);setImages(photos);setEdit({title:current.listing.title,description:current.listing.description,price:current.listing.price_cents===null?"":(current.listing.price_cents/100).toFixed(2),minimum:current.listing.minimum_price_cents===null?"":(current.listing.minimum_price_cents/100).toFixed(2),effective:current.listing.effective_price_cents===null?"":(current.listing.effective_price_cents/100).toFixed(2),condition:current.listing.condition||"",category:current.listing.external_category||"",attributes:JSON.stringify(current.listing.external_attributes||{},null,2),selectedImages:current.listing.selected_image_ids||[]})}
      setError("");
      await onChanged();
    } catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }

  async function createLocalListing(){
    if(!selectedProduct)return;
    setBusy(true);
    try{
      const current=await send<Link>("/marketplace-cards/listings","POST",{card_id:card.id,product_id:selectedProduct});
      setLinked(current.listing);setSelected(current.listing?.id||"");setError("");
      if(current.listing){const photos=await api<ProductImage[]>(`/marketplace-cards/products/${current.listing.product_id}/images`);setImages(photos);setEdit({title:current.listing.title,description:current.listing.description,price:current.listing.price_cents===null?"":(current.listing.price_cents/100).toFixed(2),minimum:"",effective:"",condition:current.listing.condition||"",category:current.listing.external_category||"",attributes:"{}",selectedImages:current.listing.selected_image_ids||[]})}
      await onChanged();
    }catch(reason){setError((reason as Error).message)}finally{setBusy(false)}
  }

  async function recordNegotiation(){
    if(negotiationKind==="offer"&&!negotiationAmount)return;
    setBusy(true);
    try{
      await send(`/cards/${card.id}/marketplace/negotiations`,"POST",{
        kind:negotiationKind,
        ...(negotiationKind==="offer"?{amount_cents:Math.round(Number(negotiationAmount)*100)}:{}),
        message:negotiationMessage,
      });
      const entries=await api<MarketplaceHistory[]>(`/cards/${card.id}/marketplace/history`);
      setHistory(entries);setNegotiationAmount("");setNegotiationMessage("");setError("");
    }catch(reason){setError((reason as Error).message)}finally{setBusy(false)}
  }

  async function unlink() {
    setBusy(true);
    try {
      await send(`/cards/${card.id}/marketplace`, "DELETE");
      setLinked(null);
      setSelected("");
      setError("");
      await onChanged();
    } catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }

  async function transition(nextState: Listing["marketplace_state"]) {
    if (!linked) return;
    setBusy(true);
    try {
      const current = await send<Link>(`/cards/${card.id}/marketplace`, "PATCH", {
        expected_state: linked.marketplace_state,
        next_state: nextState,
      });
      setLinked(current.listing);
      setError("");
      await onChanged();
    } catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }

  async function saveListing(){
    if(!linked)return;
    const cents=(value:string)=>value.trim()===""?null:Number.isFinite(Number(value))?Math.round(Number(value)*100):Number.NaN;
    let externalAttributes:Record<string,unknown>;
    try{const parsed=JSON.parse(edit.attributes);if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw new Error("Use um objeto JSON para os atributos.");externalAttributes=parsed}catch(reason){setError((reason as Error).message);return}
    const price=cents(edit.price),minimum=cents(edit.minimum),effective=cents(edit.effective);
    if(price!==null&&!Number.isSafeInteger(price)||minimum!==null&&!Number.isSafeInteger(minimum)||effective!==null&&!Number.isSafeInteger(effective)){setError("Informe valores monetários válidos.");return}
    setBusy(true);
    try{
      const current=await send<Link>(`/cards/${card.id}/marketplace/details`,"PATCH",{title:edit.title,description:edit.description,price_cents:price,minimum_price_cents:minimum,effective_price_cents:effective,condition:edit.condition,external_category:edit.category,external_attributes:externalAttributes,selected_image_ids:edit.selectedImages});
      setLinked(current.listing);const entries=await api<MarketplaceHistory[]>(`/cards/${card.id}/marketplace/history`);setHistory(entries);setError("");await onChanged();
    }catch(reason){setError((reason as Error).message)}finally{setBusy(false)}
  }

  return <section className="rounded-lg border border-[#dfe1e6] p-3" aria-label="Anúncio vinculado">
    <h3 className="mb-2 text-sm font-semibold">Anúncio do Rumo</h3>
    {linked ? <div className="mb-3 text-sm">
      <p className="font-medium">{linked.title}</p>
      <p className="text-xs text-[#626f86]">Fluxo: {linked.marketplace_state} · Externo: {linked.external_state || "não publicado"} · Sincronização: {linked.sync_state}</p>
      <details className="mt-3 rounded border p-2"><summary className="cursor-pointer text-xs font-semibold">Editar dados do anúncio</summary><div className="mt-3 grid gap-2 sm:grid-cols-2">
        <label className="text-xs">Título<input maxLength={90} className="mt-1 min-h-10 w-full rounded border p-2 text-sm" value={edit.title} onChange={event=>setEdit({...edit,title:event.target.value})}/></label>
        <label className="text-xs">Condição do produto<input maxLength={120} className="mt-1 min-h-10 w-full rounded border p-2 text-sm" value={edit.condition} onChange={event=>setEdit({...edit,condition:event.target.value})}/></label>
        <label className="text-xs sm:col-span-2">Descrição<textarea maxLength={6000} className="mt-1 w-full rounded border p-2 text-sm" rows={3} value={edit.description} onChange={event=>setEdit({...edit,description:event.target.value})}/></label>
        <label className="text-xs">Preço anunciado (R$)<input type="number" min="0" step="0.01" className="mt-1 min-h-10 w-full rounded border p-2 text-sm" value={edit.price} onChange={event=>setEdit({...edit,price:event.target.value})}/></label>
        <label className="text-xs">Preço mínimo (R$)<input type="number" min="0" step="0.01" className="mt-1 min-h-10 w-full rounded border p-2 text-sm" value={edit.minimum} onChange={event=>setEdit({...edit,minimum:event.target.value})}/></label>
        <label className="text-xs">Preço efetivo (R$)<input type="number" min="0" step="0.01" className="mt-1 min-h-10 w-full rounded border p-2 text-sm" value={edit.effective} onChange={event=>setEdit({...edit,effective:event.target.value})}/></label>
        <label className="text-xs">Categoria do marketplace<input maxLength={120} className="mt-1 min-h-10 w-full rounded border p-2 text-sm" value={edit.category} onChange={event=>setEdit({...edit,category:event.target.value})}/></label>
        <label className="text-xs sm:col-span-2">Atributos do marketplace (JSON)<textarea className="mt-1 w-full rounded border p-2 font-mono text-xs" rows={4} value={edit.attributes} onChange={event=>setEdit({...edit,attributes:event.target.value})}/></label>
        <fieldset className="text-xs sm:col-span-2"><legend className="font-semibold">Fotos do produto (até 6)</legend><div className="mt-1 grid gap-1 sm:grid-cols-2">{images.map(photo=><label key={photo.id} className="flex items-center gap-2 rounded border p-2"><input type="checkbox" checked={edit.selectedImages.includes(photo.id)} disabled={busy||!edit.selectedImages.includes(photo.id)&&edit.selectedImages.length>=6} onChange={event=>setEdit({...edit,selectedImages:event.target.checked?[...edit.selectedImages,photo.id]:edit.selectedImages.filter(id=>id!==photo.id)})}/><span className="break-all">{photo.file_name} · {Math.ceil(photo.size_bytes/1024)} KB</span></label>)}</div>{images.length===0&&<p className="mt-1 text-[#626f86]">Nenhuma foto foi enviada para este produto.</p>}</fieldset>
        <button type="button" disabled={busy} onClick={()=>void saveListing()} className="min-h-10 rounded bg-blue-700 px-3 text-sm text-white disabled:opacity-50 sm:col-span-2">{busy?"Salvando…":"Salvar dados do anúncio"}</button>
      </div></details>
      {stateOptions[linked.marketplace_state].length > 0 && <label className="mt-2 block text-xs">Próxima etapa
        <select aria-label="Próxima etapa do anúncio" className="mt-1 min-h-10 w-full rounded border p-2 text-sm" value="" disabled={busy} onChange={(event) => { const next = event.target.value as Listing["marketplace_state"]; if (next) void transition(next); }}>
          <option value="">Selecione uma transição</option>
          {stateOptions[linked.marketplace_state].map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>}
      {linked.external_url && <a className="text-xs text-blue-700 underline" href={linked.external_url} target="_blank" rel="noreferrer">Abrir anúncio publicado</a>}
      <div className="mt-3 border-t pt-3">
        <h4 className="text-xs font-semibold">Propostas e negociações locais</h4>
        <label className="mt-2 block text-xs">Tipo<select className="mt-1 min-h-10 w-full rounded border p-2 text-sm" value={negotiationKind} disabled={busy} onChange={event=>setNegotiationKind(event.target.value as typeof negotiationKind)}><option value="negotiation_note">Anotação</option><option value="offer">Proposta de valor</option></select></label>
        {negotiationKind==="offer"&&<label className="mt-2 block text-xs">Valor proposto (R$)<input type="number" min="0" step="0.01" className="mt-1 min-h-10 w-full rounded border p-2 text-sm" value={negotiationAmount} onChange={event=>setNegotiationAmount(event.target.value)}/></label>}
        <label className="mt-2 block text-xs">Observação<textarea maxLength={4000} className="mt-1 w-full rounded border p-2 text-sm" value={negotiationMessage} onChange={event=>setNegotiationMessage(event.target.value)}/></label>
        <button type="button" disabled={busy||(negotiationKind==="offer"&&!negotiationAmount)||(negotiationKind==="negotiation_note"&&!negotiationMessage.trim())} onClick={()=>void recordNegotiation()} className="mt-2 min-h-10 rounded border px-3 text-sm disabled:opacity-50">Registrar</button>
        <ol className="mt-2 space-y-1 text-xs">{history.map(entry=><li key={entry.id}>{new Date(entry.created_at).toLocaleString("pt-BR")} · {entry.event_type==="state_transition"?`${entry.from_state} → ${entry.to_state}`:entry.event_type==="offer"?`Proposta R$ ${((entry.amount_cents||0)/100).toFixed(2)}`:entry.event_type==="listing_updated"?`Dados do anúncio alterados${entry.changes?`: ${Object.keys(entry.changes).join(", ")}`:""}`:"Anotação"}{entry.message?` · ${entry.message}`:""}</li>)}</ol>
      </div>
    </div> : <p className="mb-3 text-xs text-[#626f86]">Vincule um anúncio local existente. A integração OLX permanece opcional.</p>}
    {!linked&&<div className="flex flex-wrap items-center gap-2">
      <select aria-label="Anúncio local" className="min-h-10 min-w-0 flex-1 rounded border p-2 text-sm" value={selected} onChange={(event) => setSelected(event.target.value)} disabled={busy}>
        <option value="">Selecione um anúncio</option>
        {listings.map((listing) => <option key={listing.id} value={listing.id}>{listing.title || "Anúncio sem título"}</option>)}
      </select>
      <button className="min-h-10 rounded bg-blue-700 px-3 text-sm text-white disabled:opacity-50" disabled={busy || !selected} onClick={() => void link()}>{busy ? "Salvando…" : "Vincular"}</button>
    </div>}
    {!linked&&products.length>0&&<div className="mt-2 flex flex-wrap items-center gap-2"><select aria-label="Produto local para rascunho" className="min-h-10 min-w-0 flex-1 rounded border p-2 text-sm" value={selectedProduct} onChange={event=>setSelectedProduct(event.target.value)} disabled={busy}>{products.map(product=><option key={product.id} value={product.id}>{product.name} · {product.condition||"condição não informada"}</option>)}</select><button type="button" className="min-h-10 rounded border px-3 text-sm disabled:opacity-50" disabled={busy||!selectedProduct} onClick={()=>void createLocalListing()}>Criar rascunho local</button></div>}
    {linked&&<button className="min-h-10 rounded border px-3 text-sm disabled:opacity-50" disabled={busy} onClick={()=>void unlink()}>Desvincular</button>}
    {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
  </section>;
}
