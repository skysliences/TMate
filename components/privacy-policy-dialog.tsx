'use client';
import { ShieldCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function PrivacyPolicyDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div className="app-update-backdrop">
      <button
        type="button"
        className="app-update-scrim"
        aria-label="关闭隐私政策"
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
              <ShieldCheck size={13} /> 隐私与安全声明
            </span>
            <h2 id="tmate-privacy-title">TMate 隐私政策</h2>
          </div>
          <button
            type="button"
            className="app-update-close"
            aria-label="关闭"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="privacy-dialog-body">
          <section>
            <h3>1. 不采集个人数据与广告追踪</h3>
            <p>
              TMate 客户端本身不接入任何广告 SDK、行为统计分析或跨应用追踪（NSPrivacyTracking = false），开发者不会收集、出售或共享你的个人身份信息与车辆数据。
            </p>
          </section>

          <section>
            <h3>2. 只读直连与本地凭证存储</h3>
            <p>
              你填写的 Grafana 地址、自建服务地址、访问密钥、电费单价或可选高德 Web Key 仅保存在当前设备的本地存储中，用于直接向你指定的数据服务发起只读查询。本应用不支持任何远程控车操作，也不会读取车辆官方账号密码或访问令牌表。
            </p>
          </section>

          <section>
            <h3>3. 第三方地图底图服务</h3>
            <p>
              查看行程轨迹时，应用会向你选择的地图服务（默认 OpenStreetMap 开源底图，或你自行配置的高德地图服务）请求地图瓦片以渲染街道背景，相关网络请求遵循对应地图服务商的隐私条款。
            </p>
          </section>

          <section>
            <h3>4. 数据清除与控制权</h3>
            <p>
              你可以随时在「设置 → 数据源」点击断开连接以立即清除本机保存的会话凭证；卸载应用将自动删除本机保存的全部偏好设置。
            </p>
          </section>

          <section>
            <h3>5. 独立第三方免责声明</h3>
            <p>
              TMate 是基于开源项目 TeslaMate 开发的独立第三方只读数据工具，与 Tesla, Inc. 无任何官方关联、授权或背书。
            </p>
          </section>
        </div>

        <div className="app-update-actions" style={{ marginTop: 14 }}>
          <Button type="button" onClick={onClose}>
            我知道了
          </Button>
        </div>
      </dialog>
    </div>
  );
}
