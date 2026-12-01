// The logo pictures on the phone, under the app's document folder (paths kept relative: that folder can move).
import { Directory, File, Paths } from 'expo-file-system';

export async function writeLogo(path: string, content: string | Uint8Array): Promise<void> {
  const parts = path.split('/');
  const name = parts.pop() as string;
  const folder = new Directory(Paths.document, ...parts);
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  const file = new File(folder, name);
  if (!file.exists) file.create();
  await file.write(content);
}

// What to draw: the vector's text, or for a picture its file address. null when the file is not there (a new phone,
// cleared storage).
export async function readLogo(path: string): Promise<string | null> {
  const file = new File(Paths.document, ...path.split('/'));
  if (!file.exists) return null;
  return path.endsWith('.svg') ? file.text() : file.uri;
}
