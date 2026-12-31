'use client';

import { usePathname } from '@k8ordo/framework';
import { FlaskIcon } from '@k8ordo/ui/icons';
import { useState } from 'react';
import type { FC } from 'react';

import { Dock, DockLink } from '@/components/dock/dock';
import { DockMenu } from '@/components/dock/dock-menu';

import { LabLinks } from '../lab-links/lab-links';
import { navCurrentOf } from '../nav-current';
import { isInLab, LINKS } from '../site-destinations';

export const SiteDock: FC = () => {
  const pathname = usePathname();
  const [isLabOpen, setIsLabOpen] = useState(false);

  return (
    <Dock>
      {LINKS.map(({ label, path, icon }) => (
        <li key={path}>
          <DockLink
            current={navCurrentOf(pathname, path)}
            href={path}
            icon={icon}
            label={label}
          />
        </li>
      ))}
      <li>
        <DockMenu
          icon={<FlaskIcon size="md" />}
          isCurrent={isInLab(pathname, navCurrentOf)}
          isOpen={isLabOpen}
          label="Lab"
          onChange={setIsLabOpen}
        >
          <LabLinks
            onNavigate={() => {
              setIsLabOpen(false);
            }}
            pathname={pathname}
          />
        </DockMenu>
      </li>
    </Dock>
  );
};
