import JSZip from 'jszip';
import firebaseConfig from '../../firebase-applet-config.json';
import { STANDALONE_HTML } from '../data/standaloneHtml';

const readmeFiles = import.meta.glob(['/README.md'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const GOOGLE_SERVICES_JSON =
  JSON.stringify(
    {
      project_info: {
        project_number: firebaseConfig.messagingSenderId,
        project_id: firebaseConfig.projectId,
        firebase_url: `https://${firebaseConfig.authDomain}`,
        storage_bucket: firebaseConfig.storageBucket,
      },
      web_app_config: {
        projectId: firebaseConfig.projectId,
        appId: firebaseConfig.appId,
        apiKey: firebaseConfig.apiKey,
        authDomain: firebaseConfig.authDomain,
        firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
        storageBucket: firebaseConfig.storageBucket,
        messagingSenderId: firebaseConfig.messagingSenderId,
        oAuthClientId: firebaseConfig.oAuthClientId,
      },
      hosting: {
        public: '.',
        rewrites: [{ source: '**', destination: '/index.html' }],
      },
    },
    null,
    2
  ) + '\n';

const README_FALLBACK = `# NAVITHYA NANASALA | නවිත්‍යා නැනසල

Smart MCQ Learning Portal, EduPub Sri Lanka Syllabus (Grades 1-11), School Exam Papers, Student Ranks & Sri Lankan Teachers Directory in Galle.

## Included Files (5 Files Only)

1. \`index.html\`
2. \`app.js\`
3. \`firebase.js\`
4. \`google-services.json\`
5. \`README.md\`
`;

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function dedentBlock(code: string): string {
  const lines = code.replace(/^\r?\n/, '').replace(/\r?\n\s*$/, '').split('\n');
  return lines.map((line) => (line.startsWith('  ') ? line.slice(2) : line)).join('\n') + '\n';
}

export function buildGitHubPublishBundle(rawHtml: string): {
  indexHtml: string;
  appJs: string;
  firebaseJs: string;
} {
  let html = rawHtml;
  let firebaseJs = '';
  let appJs = '';

  // Keep <style>...</style> embedded inside index.html so no extra CSS file is required
  const moduleMatch = html.match(/<script type="module">([\s\S]*?)<\/script>/);
  if (moduleMatch) {
    firebaseJs = dedentBlock(moduleMatch[1]);
    html = html.replace(
      /<script type="module">([\s\S]*?)<\/script>/,
      () => '<script type="module" src="firebase.js"></script>'
    );
  }

  const mainScriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
  if (mainScriptMatch) {
    appJs = dedentBlock(mainScriptMatch[1]);
    html = html.replace(/<script>([\s\S]*?)<\/script>/, () => '<script src="app.js"></script>');
  }

  return {
    indexHtml: html,
    appJs,
    firebaseJs,
  };
}

export function downloadStandaloneHtml(): void {
  const blob = new Blob([STANDALONE_HTML], { type: 'text/html;charset=utf-8' });
  triggerBlobDownload(blob, 'index.html');
}

export async function downloadFullProjectZip(): Promise<void> {
  const zip = new JSZip();
  const bundle = buildGitHubPublishBundle(STANDALONE_HTML);
  const readmeContent = readmeFiles['/README.md'] || README_FALLBACK;

  // Strictly only the 5 requested files at ZIP root (zero extra files or folders)
  zip.file('index.html', bundle.indexHtml);
  zip.file('app.js', bundle.appJs);
  zip.file('firebase.js', bundle.firebaseJs);
  zip.file('google-services.json', GOOGLE_SERVICES_JSON);
  zip.file('README.md', readmeContent);

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(blob, 'navithya-nanasala-web.zip');
}
