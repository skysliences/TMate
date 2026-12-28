import { TripMap, TripRoute, MapRect } from '../TripMap';
import { common } from '@kit.AbilityKit';
import { webview } from '@kit.ArkWeb';
import { preferences } from '@kit.ArkData';
import { i18n } from '@kit.LocalizationKit';
import { credentials, decode, Message, Transport } from '../Transport';
import { Policy, PolicyBundle, selectPolicy } from '../Policy';

class PageBridge {
  private receive: (raw: string) => void;
  private active: () => boolean;

  constructor(receive: (raw: string) => void, active: () => boolean) {
    this.receive = receive;
    this.active = active;
  }

  send(raw: string): void {
    if (this.active()) {
      this.receive(raw);
    }
  }

  credentials(operation: string, value: string): string {
    return this.active() ? credentials(operation, value) : '';
  }
}

@Entry
@Component
struct Index {
  private context: common.UIAbilityContext = this.getUIContext().getHostContext() as common.UIAbilityContext;
  private controller: webview.WebviewController = new webview.WebviewController();
  private transport: Transport = new Transport();
  private bridge: PageBridge = new PageBridge((raw: string) => this.receive(raw), () => this.accepted);
  private store?: preferences.Preferences;
  private bundle?: PolicyBundle;
  private vehicleRequest: number = 0;
  private vehicleGranted: boolean = false;
  private tabs: string[] = ['overview', 'drives', 'charges', 'battery', 'stats'];
  private icons: Resource[] = [$r('app.media.overview'), $r('app.media.drives'), $r('app.media.charges'),
    $r('app.media.battery'), $r('app.media.stats')];
  @State private accepted: boolean = false;
  @State private busy: boolean = false;
  @State private panel: string = 'first';
  @State private policy: Policy = new Policy();
  @State private labels: string[] = [];
  @State private selected: string = 'settings';
  @State private detail: boolean = false;
  @State private locked: boolean = true;

  @State private route: TripRoute | undefined = undefined;
  @State private rect: MapRect | undefined = undefined;
  private mapId: number = 0;

  private closeMap(): void {
    this.route = undefined;
    this.rect = undefined;
    this.mapId = 0;
  }

  private mapError(code: number): void {
    const id = this.mapId;
    this.closeMap();
    console.warn('TMate MapKit error ' + code);
    this.run("window.dispatchEvent(new CustomEvent('tmate:map-error',{detail:" + id + "}))");
  }

  private updateMap(message: Message): void {
    if (!this.accepted || this.panel || !Number.isSafeInteger(message.mapId) || message.mapId <= 0) return;
    try {
      if (message.action === 'mapOpen') {
        this.mapId = message.mapId;
        this.route = new TripRoute(message.points, this.getUIContext().vp2px(34));
      } else if (this.mapId !== message.mapId) {
        return;
      } else if (message.action === 'mapClose') {
        this.closeMap();
      } else if (message.action === 'mapView') {
        this.route?.view(message.command);
      } else if (message.action === 'mapRect') {
        const r = message.rect;
        this.rect = r && r.width > 0 && r.height > 0 ?
          { x: this.getUIContext().px2vp(r.x), y: this.getUIContext().px2vp(r.y),
            width: this.getUIContext().px2vp(r.width), height: this.getUIContext().px2vp(r.height) } : undefined;
      }
    } catch {
      this.mapError(-2);
    }
  }

  aboutToAppear(): void {
    try {
      const bytes = this.context.resourceManager.getRawFileContentSync('policies.json');
      this.bundle = JSON.parse(decode(bytes)) as PolicyBundle;
      this.policy = selectPolicy(this.bundle, i18n.System.getSystemLanguage());
      this.store = preferences.getPreferencesSync(this.context, { name: 'privacy' });
      if (!this.policy.text || !this.bundle.revision) {
        this.panel = 'error';
        return;
      }
      if (this.store.getSync('accepted', '') === this.bundle.revision) {
        this.panel = '';
        this.accepted = true;
      }
    } catch {
      this.panel = 'error';
    }
  }

  aboutToDisappear(): void {
    this.transport.close();
  }

  private async consent(allow: boolean): Promise<void> {
    if (this.busy || !this.store || !this.bundle) {
      return;
    }
    this.busy = true;
    try {
      this.store.putSync('accepted', allow ? this.bundle.revision : '');
      await this.store.flush();
      this.accepted = allow;
      if (!allow) {
        this.vehicleGranted = false;
        this.transport.close();
        await this.context.terminateSelf();
      } else {
        this.panel = '';
      }
    } catch {
      this.panel = 'error';
    } finally {
      this.busy = false;
    }
  }

  private run(code: string): void {
    this.controller.runJavaScript(code).catch(() => {});
  }

  private reply(id: number, success: boolean, encoded: string): void {
    if (this.accepted && Number.isSafeInteger(id)) {
      this.run('window.tmateReply(' + id + ',' + success + ',' + JSON.stringify(encoded) + ')');
    }
  }

  private answerVehicle(allow: boolean): void {
    this.vehicleGranted = allow;
    this.panel = '';
    this.reply(this.vehicleRequest, true, allow ? 'true' : 'false');
    this.vehicleRequest = 0;
  }

  private receive(raw: string): void {
    let message: Message;
    try {
      message = JSON.parse(raw) as Message;
    } catch {
      return;
    }
    if (!message || typeof message.action !== 'string' || !Number.isSafeInteger(message.id)) {
      return;
    }
    if (message.action.startsWith('map')) {
      this.updateMap(message);
    } else if (message.action === 'navigation') {
      this.labels = message.labels;
      this.selected = message.tab;
      this.locked = message.locked;
      this.detail = message.detail;
    } else if (message.action === 'cancel') {
      this.transport.cancel(message.requestId);
      if (this.panel === 'vehicle' && message.requestId === this.vehicleRequest) {
        this.answerVehicle(false);
      }
    } else if (message.action === 'http' && this.vehicleGranted) {
      this.transport.request(message).then((data: string) => this.reply(message.id, true, data))
        .catch(() => this.reply(message.id, false, 'Request failed'));
    } else if (message.action === 'vehicle' && this.vehicleGranted) {
      this.reply(message.id, true, 'true');
    } else if ((message.action === 'policy' || message.action === 'vehicle') && this.bundle && !this.panel) {
      this.policy = selectPolicy(this.bundle, message.language || i18n.System.getSystemLanguage());
      this.vehicleRequest = message.id;
      this.panel = message.action;
    } else {
      this.reply(message.id, false, 'Unavailable');
    }
  }

  onBackPress(): boolean {
    if (this.busy) {
      return true;
    }
    if (this.panel === 'vehicle') {
      this.answerVehicle(false);
    } else if (this.panel === 'withdraw') {
      this.panel = 'policy';
    } else if (this.panel === 'policy') {
      this.panel = '';
    } else if (this.detail) {
      this.run("window.dispatchEvent(new Event('tmate:native-back'))");
    } else {
      return false;
    }
    return true;
  }

  @Builder
  navigation() {
    Row() {
      ForEach(this.tabs, (tab: string, index: number) => {
        Column({ space: 3 }) {
          Image(this.icons[index]).width(22).height(22).fillColor(this.selected === tab ? '#0763D9' : '#465A71')
          Text(this.labels[index]).maxLines(1).minFontSize(9).maxFontSize(12)
            .fontColor(this.selected === tab ? '#075CCD' : '#384E69')
        }
        .height(52).layoutWeight(1).justifyContent(FlexAlign.Center)
        .backgroundColor(this.selected === tab ? '#E0F1FF' : Color.Transparent).borderRadius(21)
        .enabled(!this.locked)
        .onClick(() => {
          this.run("window.dispatchEvent(new CustomEvent('tmate:native-tab-select',{detail:{tab:'" + tab + "'}}))");
        })
      }, (tab: string) => tab)
    }.width('100%').padding(6).backgroundColor('#F6FAFF')
  }

  @Builder
  privacyPanel() {
    Column() {
      Column({ space: 16 }) {
        Row({ space: 10 }) {
          Image($r('app.media.app_icon')).width(36).height(36).borderRadius(10)
          Text(this.panel === 'vehicle' ? this.policy.vehicle_title : 'TMate')
            .fontSize(20).fontWeight(FontWeight.Bold).fontColor('#152943').layoutWeight(1)
        }.width('100%')
        Scroll() {
          Text(this.panel === 'error' ? this.policy.error || 'TMate · Privacy data unavailable' :
            this.panel === 'vehicle' ? this.policy.vehicle_copy :
            this.panel === 'withdraw' ? this.policy.confirm : this.policy.text)
            .fontSize(16).lineHeight(25).fontColor('#354A62').width('100%')
        }.layoutWeight(1).align(Alignment.TopStart).scrollBar(BarState.Auto)
        if (this.panel === 'error') {
          Button(this.policy.close || 'OK').onClick(() => { this.context.terminateSelf(); })
        } else if (this.panel === 'policy' || this.panel === 'withdraw') {
          Button(this.policy.withdraw).width('100%').fontColor('#AC2C29').backgroundColor('#FFF1F0')
            .onClick(() => {
              if (this.panel === 'policy') {
                this.panel = 'withdraw';
              } else {
                this.consent(false);
              }
            })
          Button(this.panel === 'withdraw' ? this.policy.cancel : this.policy.close).width('100%')
            .backgroundColor('#0962D3').onClick(() => { this.onBackPress(); })
        } else {
          Row({ space: 10 }) {
            Button(this.policy.decline).layoutWeight(1).fontColor('#344860').backgroundColor('#E9F0F8')
              .onClick(() => {
                if (this.panel === 'vehicle') {
                  this.answerVehicle(false);
                } else {
                  this.context.terminateSelf();
                }
              })
            Button(this.policy.accept).layoutWeight(1).backgroundColor('#0962D3')
              .onClick(() => {
                if (this.panel === 'vehicle') {
                  this.answerVehicle(true);
                } else {
                  this.consent(true);
                }
              })
          }.width('100%')
        }
      }.width('100%').constraintSize({ maxWidth: 560, maxHeight: 760 })
      .height(this.panel === 'vehicle' ? '76%' : '92%').backgroundColor(Color.White)
      .borderRadius(26).padding(20).enabled(!this.busy)
    }.width('100%').height('100%').padding(16).justifyContent(FlexAlign.Center).backgroundColor('#DFEDFD')
  }

  build() {
    Stack() {
      if (this.accepted) {
        Column() {
          Web({ src: $rawfile('www/index.html'), controller: this.controller })
            .javaScriptAccess(true).domStorageAccess(true).fileAccess(false)
            // The keyboard covers the fixed navigation row. Resizing the Web
            // layout or removing that row feeds a new height back into ArkWeb.
            .keyboardAvoidMode(WebKeyboardAvoidMode.RESIZE_VISUAL)
            .onlineImageAccess(true)
            .javaScriptProxy({ object: this.bridge, name: 'tmateHarmony',
              methodList: ['send', 'credentials'], controller: this.controller })
            .onOverrideUrlLoading((request: WebResourceRequest) =>
              request.getRequestUrl() !== 'resource://rawfile/www/index.html')
            .width('100%').layoutWeight(1)
          if (this.labels.length >= 5 && !this.detail) {
            this.navigation()
          }
        }.width('100%').height('100%').enabled(!this.panel)
      }
      if (this.accepted && this.route && !this.panel) {
        Stack() {
          TripMap({ route: this.route, failed: (code: number) => this.mapError(code) })
        }.width(this.rect?.width ?? 320).height(this.rect?.height ?? 180)
          .position({ x: this.rect?.x ?? 0, y: this.rect?.y ?? 0 })
          .visibility(this.rect ? Visibility.Visible : Visibility.Hidden)
          .clip(true).borderRadius(16)
      }
      if (this.panel) {
        this.privacyPanel()
      }
    }.width('100%').height('100%').backgroundColor('#EEF3FA')
  }
}
