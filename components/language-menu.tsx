'use client';

import { useState } from 'react';
import { Globe } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { languages, useI18n } from '@/lib/i18n';

export function LanguageMenu() {
  const { t, preference, setPreference } = useI18n();
  const [saveFailed, setSaveFailed] = useState(false);
  const label = t('语言');

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          className="header-language"
          aria-label={label}
          title={label}
        >
          <Globe size={18} aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          sideOffset={8}
          className="header-language-menu"
        >
          <DropdownMenuRadioGroup
            value={preference}
            onValueChange={(value) => setSaveFailed(!setPreference(value))}
          >
            <DropdownMenuRadioItem value="system" closeOnClick>
              {t('跟随系统')}
            </DropdownMenuRadioItem>
            <DropdownMenuSeparator />
            {Object.entries(languages).map(([locale, name]) => (
              <DropdownMenuRadioItem
                key={locale}
                value={locale}
                lang={locale}
                closeOnClick
              >
                {name}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {saveFailed && (
        <span className="header-language-error" role="alert">
          {t('语言保存失败')}
        </span>
      )}
    </>
  );
}
