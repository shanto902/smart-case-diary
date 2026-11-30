import { Directory, File, Paths } from 'expo-file-system';

const BEN_TRAINEDDATA_URL =
  'https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/ben.traineddata';
const ENG_TRAINEDDATA_URL =
  'https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/eng.traineddata';

export interface TessdataStatus {
  benInstalled: boolean;
  engInstalled: boolean;
  dataPath: string;
}

function getTessdataDir(): Directory {
  return new Directory(Paths.document, 'tessdata');
}

/**
 * Tesseract's `init(dataPath, lang)` expects the parent directory of `tessdata/`.
 */
export function getTesseractDataPath(): string {
  const uri = Paths.document.uri;
  return uri.startsWith('file://') ? uri.slice('file://'.length) : uri;
}

export function getTessdataStatus(): TessdataStatus {
  const dir = getTessdataDir();
  const benFile = new File(dir, 'ben.traineddata');
  const engFile = new File(dir, 'eng.traineddata');

  return {
    benInstalled: benFile.exists && benFile.size > 100_000,
    engInstalled: engFile.exists && engFile.size > 100_000,
    dataPath: getTesseractDataPath(),
  };
}

export async function downloadBanglaTessdata(): Promise<{
  success: boolean;
  messageBn: string;
}> {
  try {
    const dir = getTessdataDir();
    if (!dir.exists) {
      dir.create({ intermediates: true });
    }

    const benFile = new File(dir, 'ben.traineddata');
    if (!benFile.exists || benFile.size < 100_000) {
      await File.downloadFileAsync(BEN_TRAINEDDATA_URL, benFile, {
        idempotent: true,
      });
    }

    const engFile = new File(dir, 'eng.traineddata');
    if (!engFile.exists || engFile.size < 100_000) {
      await File.downloadFileAsync(ENG_TRAINEDDATA_URL, engFile, {
        idempotent: true,
      });
    }

    return {
      success: true,
      messageBn:
        'বাংলা ও ইংরেজি অফলাইন OCR মডেল (ben + eng) ডাউনলোড সম্পন্ন হয়েছে।',
    };
  } catch (err) {
    return {
      success: false,
      messageBn:
        err instanceof Error
          ? `মডেল ডাউনলোড ব্যর্থ হয়েছে: ${err.message}`
          : 'ইন্টারনেট সংযোগ না থাকায় মডেল ডাউনলোড করা যায়নি।',
    };
  }
}
