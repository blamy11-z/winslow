// The clock hands out signatures as 48 bytes, the contract wants the same point written out in full, in 96.
import { bls12_381 } from '@noble/curves/bls12-381';

const { ProjectivePoint } = bls12_381.G1;

export const expand = (signature: string): Uint8Array => ProjectivePoint.fromHex(signature).toRawBytes(false);
export const compress = (point: Uint8Array): string => ProjectivePoint.fromHex(point).toHex(true);
