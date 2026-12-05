import OmniaApp from '@/components/OmniaApp';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{path:string[]}>}) {const {path}=await params;return <OmniaApp initialPath={'/'+path.join('/')} />;}
