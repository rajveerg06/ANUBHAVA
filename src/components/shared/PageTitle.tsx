import { PageBackButton } from './PageBackButton';

interface PageTitleProps {
  title: string;
  showBackButton?: boolean;
  backButtonLabel?: string;
  onBack?: () => void;
}

export function PageTitle({
  title,
  showBackButton = true,
  backButtonLabel = 'Back to Dashboard',
  onBack
}: PageTitleProps) {
  return (
    <div className="mb-6 flex items-center justify-between">
      <h2 className="text-2xl font-bold">{title}</h2>
      {showBackButton && (
        <PageBackButton label={backButtonLabel} onClick={onBack} />
      )}
    </div>
  );
}
