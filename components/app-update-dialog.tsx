'use client';
import { useI18n } from '@/lib/i18n';
import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Download,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  formatReleaseSize,
  isBelowMinimumVersion,
  isDirectApkUrl,
  performAppUpdate,
  type AppUpdateCheckResult,
  type DownloadProgressEvent,
} from '@/lib/app-updater';
import { formatPercent } from '@/lib/locale-number';
import { isAndroidApp } from '@/lib/native-transport';
import {
  displayError,
  localizedMessage,
  translateDisplayError,
  type DisplayError,
} from '@/lib/localized-errors';

export function AppUpdateDialog({
  result,
  open,
  onClose,
  onSkipVersion,
}: {
  result: AppUpdateCheckResult | null;
  open: boolean;
  onClose: () => void;
  onSkipVersion: (version: string) => void;
}) {
  const { formatLocale, language, t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<DownloadProgressEvent | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<DisplayError>('');

  if (!open || !result || !result.hasUpdate || !result.latest) return null;

  const release = result.latest;
  const force = result.forceUpdate;
  const directApk = isAndroidApp() && isDirectApkUrl(release.downloadUrl);
  const sizeLabel = formatReleaseSize(release.fileSizeBytes, formatLocale);

  async function handleUpdate() {
    setBusy(true);
    setError('');
    setNote('');
    setProgress(null);
    try {
      const outcome = await performAppUpdate(release, (evt) => {
        setProgress(evt);
      });
      if (outcome.status === 'permission_required') {
        setNote(
          '请在系统设置中允许 TMate 安装应用，返回后再次点击「立即更新」即可自动完成安装。',
        );
      } else if (outcome.status === 'installing') {
        setNote('安装包校验通过，已唤起系统安装器。');
      } else {
        setNote('已打开下载页面，请按照提示完成安装。');
      }
    } catch (err) {
      setError(displayError(err, '更新失败，请稍后重试'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app-update-backdrop">
      {!force && !busy && (
        <button
          type="button"
          className="app-update-scrim"
          aria-label={t('关闭更新提示')}
          onClick={onClose}
        />
      )}
      <dialog
        open
        aria-modal="true"
        aria-labelledby="tmate-update-title"
        className="app-update-dialog"
      >
        <div className="app-update-head">
          <div className="app-update-title-group">
            <span className={`app-update-pill ${force ? 'is-force' : ''}`}>
              {force ? (
                <>
                  <AlertTriangle size={13} /> {t('强制更新')}{' '}
                </>
              ) : (
                <>
                  <Sparkles size={13} /> {t('发现新版本')}{' '}
                </>
              )}
            </span>
            <h2 id="tmate-update-title">
              {release.title || `TMate v${release.version}`}
            </h2>
          </div>
          {!force && !busy && (
            <button
              type="button"
              className="app-update-close"
              aria-label={t('稍后提醒')}
              onClick={onClose}
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div className="app-update-versions">
          <span className="version-chip">v{result.currentVersion}</span>
          <ArrowRight size={14} className="muted-arrow" />
          <span className="version-chip is-new">
            v{release.version}
            {release.buildNumber > 0 ? ` · ${t('构建 {0}', release.buildNumber)}` : ''}
          </span>
          {sizeLabel && <span className="version-meta">{sizeLabel}</span>}
        </div>

        {force && (
          <p className="app-update-force-note">
            {isBelowMinimumVersion(
              result.currentVersion,
              release.minSupportedVersion,
            )
              ? t(
                  '当前版本低于最低兼容要求（v{0}），为确保数据采集与接口兼容，请更新后继续使用。',
                  release.minSupportedVersion,
                )
              : localizedMessage('requiredUpdate', language)}
          </p>
        )}

        {release.releaseNotes && (
          <div className="app-update-notes">
            <div className="app-update-notes-label">{t('更新内容')}</div>
            <p>{release.releaseNotes}</p>
          </div>
        )}

        {release.sha256 && directApk && (
          <p className="app-update-verify">
            <ShieldCheck size={14} />{' '}
            {t('已开启安装包 SHA-256 完整性校验')}{' '}
          </p>
        )}

        {busy && directApk && (
          <div className="app-update-progress-wrap" aria-live="polite">
            <div className="app-update-progress-meta">
              <span>
                {progress && progress.progress > 0
                  ? t('正在下载安装包… {0}', formatPercent(progress.progress, formatLocale))
                  : t('正在连接下载服务…')}
              </span>
              {progress && progress.totalBytes > 0 && (
                <span>
                  {formatReleaseSize(progress.downloadedBytes, formatLocale)} /{' '}
                  {formatReleaseSize(progress.totalBytes, formatLocale)}
                </span>
              )}
            </div>
            <div className="app-update-progress-track">
              <div
                className="app-update-progress-bar"
                style={{ width: `${progress?.progress ?? 8}%` }}
              />
            </div>
          </div>
        )}

        {note && <p className="app-update-feedback">{t(note)}</p>}
        {error && (
          <p role="alert" className="app-update-error">
            {translateDisplayError(error, language, t)}
          </p>
        )}

        <div className="app-update-actions">
          <Button
            type="button"
            disabled={busy || !release.downloadUrl}
            onClick={() => void handleUpdate()}
          >
            {busy ? (
              <>
                <RefreshCw size={15} className="spin" /> {t('正在更新…')}{' '}
              </>
            ) : directApk ? (
              <>
                <Download size={15} /> {t('立即下载并安装')}{' '}
              </>
            ) : (
              <>
                <ExternalLink size={15} /> {t('前往更新下载')}{' '}
              </>
            )}
          </Button>
          {!force && !busy && (
            <div className="app-update-secondary-actions">
              <Button type="button" variant="outline" onClick={onClose}>
                {' '}
                {t('稍后提醒')}{' '}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  onSkipVersion(release.version);
                  onClose();
                }}
              >
                {' '}
                {t('跳过 v')}
                {release.version}
              </Button>
            </div>
          )}
        </div>
      </dialog>
    </div>
  );
}
