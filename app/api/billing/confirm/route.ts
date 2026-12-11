import { NextResponse } from 'next/server';
import { apiError, readBoundedJson, requireAuthenticatedWallet } from '../../../../server/lib/billing/http';
import { getSharedKeystore } from '../../../../server/lib/billing/keystore';
import { verifyUsdcTransferOnChain } from '../../../../server/lib/billing/usdc-verify';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const auth = requireAuthenticatedWallet(request);
  if (auth instanceof NextResponse) return auth;
  const body = await readBoundedJson(request);
  if (!body) return apiError(400, 'invalid_json', 'Malformed JSON request body.');

  const intentId = typeof body.intentId === 'string' ? body.intentId.trim() : '';
  const signature = typeof body.txSignature === 'string' ? body.txSignature.trim() : '';
  if (!intentId || !signature) return apiError(400, 'bad_request', 'intentId and txSignature are required.');

  const result = await getSharedKeystore().confirmBillingIntent(auth.wallet, intentId, signature, (params) =>
    verifyUsdcTransferOnChain({
      signature: params.signature,
      expectedSender: params.expectedSender,
      treasury: params.treasury,
      usdcMint: params.usdcMint,
      amountAtomic: params.amountAtomic,
      expectedMemo: params.expectedMemo
    })
  );
  if (!result.ok) return apiError(result.status, result.code, result.message);
  return NextResponse.json(result.data, { headers: { 'cache-control': 'no-store' } });
}
