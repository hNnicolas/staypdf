import { useApp } from '../../app-context';
import { PageLink } from '../../components/layout/PageLink';
import { Icon } from '../../components/ui/Icon';
import type { ToolId } from '../../routes';

export function ActionList({ tools }: { tools: readonly ToolId[] }) {
  const { t } = useApp();
  return (
    <ul className="actions-grid">
      {tools.map((id) => (
        <li key={id}>
          <PageLink to={id} className="action">
            <span className="action-icon">
              <Icon name={id} size={34} />
            </span>
            <span>
              <span className="action-name">{t(`tool.${id}.name`)}</span>
              <span className="action-text">{t(`tool.${id}.text`)}</span>
            </span>
          </PageLink>
        </li>
      ))}
    </ul>
  );
}
