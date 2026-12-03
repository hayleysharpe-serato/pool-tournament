import { PageHeader, TextLink } from '@/components/ui';

export default function NotFound() {
  return (
    <div>
      <PageHeader title="Not found">This page or match does not exist, or it is not published yet.</PageHeader>
      <TextLink href="/">Back to status</TextLink>
    </div>
  );
}
