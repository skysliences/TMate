'use client';
import { useI18n } from '@/lib/i18n';
import { ShieldCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function PrivacyPolicyDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  if (!open) return null;

  return (
    <div className="app-update-backdrop">
      <button
        type="button"
        className="app-update-scrim"
        aria-label={t('关闭隐私政策')}
        onClick={onClose}
      />
      <dialog
        open
        aria-modal="true"
        aria-labelledby="tmate-privacy-title"
        className="app-update-dialog privacy-dialog"
      >
        <div className="app-update-head">
          <div className="app-update-title-group">
            <span className="app-update-pill">
              <ShieldCheck size={13} /> {t('隐私与安全声明')}{' '}
            </span>
            <h2 id="tmate-privacy-title">{t('TMate 隐私政策')}</h2>
          </div>
          <button
            type="button"
            className="app-update-close"
            aria-label={t('关闭弹窗')}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="privacy-dialog-body">
          <section>
            <h3>{t('1. 广告与追踪')}</h3>
            <p>
              {t(
                'TMate 不接入广告 SDK、行为统计分析或跨应用追踪。使用内置演示、直连 Grafana 或直连自建服务时，车辆记录不会发送给 TMate Cloud。通过「云服务」登录后，所选云服务会处理账号认证及车辆数据查询。TMate Cloud 保存与账户关联的会话记录和最后使用时间，用于管理访问权限和登录状态。',
              )}
            </p>
          </section>

          <section>
            <h3>{t('2. 只读直连与本地凭证存储')}</h3>
            <p>
              {' '}
              {t(
                '你填写的 Grafana 地址、自建服务地址、访问密钥、电费单价或可选高德 Web Key 仅保存在当前设备的本地存储中，用于直接向你指定的数据服务发起只读查询。本应用不支持任何远程控车操作，也不会读取车辆官方账号密码或访问令牌表。',
              )}{' '}
            </p>
          </section>

          <section>
            <h3>{t('3. 第三方地图底图服务')}</h3>
            <p>
              {t(
                'OpenStreetMap 或 CARTO 根据可视区域的瓦片索引返回底图。使用自配高德 Web Key 时，应用会向高德发送底图中心坐标和缩放信息。',
              )}
            </p>
            <p>
              {t(
                '连接 TMate Cloud 后，应用会将车辆和行程标识、地图焦点及缩放参数发送给 TMate Cloud。若托管地图可用，云服务会根据行程计算底图范围，再向高德请求静态地图。如托管地图不可用，可切换到开源底图。地图请求适用相应服务的隐私政策。',
              )}
            </p>
          </section>

          <section>
            <h3>{t('4. 数据清除与控制权')}</h3>
            <p>
              {t(
                '你可以在「设置 → 数据源」断开连接或退出登录，以清除本机保存的会话凭证。卸载应用会删除本机保存的偏好。若要注销云端账号或删除云端数据，请联系所连接的云服务提供方。',
              )}
            </p>
          </section>

          <section>
            <h3>{t('5. 独立第三方免责声明')}</h3>
            <p>
              {' '}
              {t(
                'TMate 是基于开源项目 TeslaMate 开发的独立第三方只读数据工具，与 Tesla, Inc. 无任何官方关联、授权或背书。',
              )}{' '}
            </p>
          </section>
        </div>

        <div className="app-update-actions" style={{ marginTop: 14 }}>
          <Button type="button" onClick={onClose}>
            {' '}
            {t('我知道了')}{' '}
          </Button>
        </div>
      </dialog>
    </div>
  );
}
