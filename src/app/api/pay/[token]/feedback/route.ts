import { NextResponse } from "next/server";
import { createSupabaseAnonymousServerClient } from "@/lib/supabase/server";
import { readFeedbackJson, validateInvoiceRating } from "@/lib/invoice-feedback";
import { hashShareToken, isValidShareToken } from "@/lib/payments/share-token";

export const dynamic = "force-dynamic";
const headers = {"Cache-Control":"private, no-store"};

export async function GET(_request: Request, {params}: {params:Promise<{token:string}>}) {
  const {token}=await params;
  if(!isValidShareToken(token)) return NextResponse.json({error:"Invoice unavailable."},{status:404,headers});
  const supabase=createSupabaseAnonymousServerClient();
  const {data,error}=await supabase.rpc("lookup_shared_invoice_feedback",{p_token_hash:hashShareToken(token)});
  if(error) return NextResponse.json({error:"Feedback is temporarily unavailable."},{status:503,headers});
  return NextResponse.json({feedback:data?.[0]??null},{headers});
}

export async function POST(request: Request, {params}: {params:Promise<{token:string}>}) {
  const {token}=await params;
  if(!isValidShareToken(token)) return NextResponse.json({error:"Invoice unavailable."},{status:404,headers});
  let body:unknown;
  try {body=await readFeedbackJson(request);}
  catch {return NextResponse.json({error:"Invalid rating."},{status:400,headers});}
  const rating=validateInvoiceRating(body);
  if(rating===null) return NextResponse.json({error:"Choose a rating from 1 to 5."},{status:400,headers});
  const comment=(body as {comment?:string}).comment;
  const supabase=createSupabaseAnonymousServerClient();
  const {data,error}=await supabase.rpc("submit_shared_invoice_feedback",{p_token_hash:hashShareToken(token),p_rating:rating,p_comment:comment??undefined});
  if(error||!data?.[0]) return NextResponse.json({error:"Feedback could not be saved."},{status:error?.code==="P0002"?404:503,headers});
  return NextResponse.json({feedback:data[0]},{headers});
}
