import bcrypt from 'bcrypt';
import crypto from 'crypto';

const SALT_ROUNDS = 10;

// Made once, on first use. A sign-in for an unknown username is compared
// against it, so it takes as long as one for a real account.
let dummyHash: Promise<string> | null = null;
const getDummyHash = () => {
  if (!dummyHash) dummyHash = bcrypt.hash(crypto.randomBytes(16).toString('hex'), SALT_ROUNDS);
  return dummyHash;
};

export class HashUtils {
  static async hash(password: string): Promise<string> {
    return bcrypt.hash(password, SALT_ROUNDS);
  }

  static async compare(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /** Compares against the given hash, or against a dummy hash when there is none. */
  static async compareOrDummy(password: string, hash: string | null | undefined): Promise<boolean> {
    if (!hash) {
      await bcrypt.compare(password, await getDummyHash());
      return false;
    }
    return bcrypt.compare(password, hash);
  }
}
