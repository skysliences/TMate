import { additionalLanguages, additionalRows } from './additional-translations';

// Each row keeps equivalent short UI messages together for review.
const regionalLanguages = [
  'zh-TW',
  'es-419',
  'pt-BR',
  'fr-FR',
  'de-DE',
  'it-IT',
  'ja-JP',
  'ko-KR',
] as const;

const rows = `语言|語言|Idioma|Idioma|Langue|Sprache|Lingua|言語|언어
跟随系统|跟隨系統|Idioma del sistema|Idioma do sistema|Langue du système|Systemsprache|Lingua di sistema|システムに従う|시스템 언어
概览|總覽|Inicio|Visão geral|Aperçu|Übersicht|Panoramica|概要|개요
行程|行程|Viajes|Viagens|Trajets|Fahrten|Viaggi|走行|주행
充电|充電|Cargas|Recargas|Recharges|Laden|Ricariche|充電|충전
电池|電池|Batería|Bateria|Batterie|Akku|Batteria|バッテリー|배터리
设置|設定|Ajustes|Configurações|Paramètres|Einstellungen|Impostazioni|設定|설정
显示|顯示|Pantalla|Exibição|Affichage|Anzeige|Schermo|表示|화면
地图|地圖|Mapa|Mapa|Carte|Karte|Mappa|地図|지도
数据源|資料來源|Fuente|Fonte|Source|Quelle|Origine|データソース|데이터 소스
关于|關於|Acerca de|Sobre|À propos|Über|Informazioni|アプリ情報|앱 정보
版本|版本|Versión|Versão|Version|Version|Versione|バージョン|버전
返回|返回|Volver|Voltar|Retour|Zurück|Indietro|戻る|뒤로
主要导航|主要導覽|Navegación principal|Navegação principal|Navigation principale|Hauptnavigation|Navigazione principale|メインナビゲーション|기본 탐색
返回主页面|返回主頁|Volver al inicio|Voltar ao início|Retour à l’accueil|Zur Startseite|Torna alla pagina principale|ホームに戻る|홈으로 돌아가기
TMate 首页|TMate 首頁|Inicio de TMate|Início do TMate|Accueil de TMate|TMate-Startseite|Home di TMate|TMate ホーム|TMate 홈
车辆概览|車輛總覽|Resumen del vehículo|Visão geral do veículo|Aperçu du véhicule|Fahrzeugübersicht|Panoramica del veicolo|車両の概要|차량 개요
切换车辆|切換車輛|Cambiar vehículo|Trocar de veículo|Changer de véhicule|Fahrzeug wechseln|Cambia veicolo|車両を切り替える|차량 변경
统计时间范围|統計期間|Período|Período|Période|Zeitraum|Periodo|集計期間|통계 기간
最近 {0} 天|最近 {0} 天|Últimos {0} días|Últimos {0} dias|{0} derniers jours|Letzte {0} Tage|Ultimi {0} giorni|過去 {0} 日間|최근 {0}일
近 {0} 天|近 {0} 天|Últimos {0} días|Últimos {0} dias|{0} derniers jours|Letzte {0} Tage|Ultimi {0} giorni|過去 {0} 日間|최근 {0}일
近 {0} 天行程|近 {0} 天行程|Viajes · {0} días|Viagens · {0} dias|Trajets · {0} j|Fahrten · {0} Tage|Viaggi · {0} gg|走行 · {0}日間|주행 · {0}일
近 {0} 天充电|近 {0} 天充電|Cargas de los últimos {0} días|Recargas dos últimos {0} dias|Recharges des {0} derniers jours|Ladevorgänge der letzten {0} Tage|Ricariche degli ultimi {0} giorni|過去 {0} 日間の充電|최근 {0}일 충전
刷新数据|重新整理資料|Actualizar datos|Atualizar dados|Actualiser les données|Daten aktualisieren|Aggiorna dati|データを更新|데이터 새로고침
演示数据|示範資料|Datos de ejemplo|Dados de exemplo|Données de démo|Demodaten|Dati dimostrativi|サンプルデータ|샘플 데이터
演示模式|示範模式|Modo de demostración|Modo de demonstração|Mode démo|Demomodus|Modalità demo|デモモード|데모 모드
演示|示範|Demostración|Demonstração|Démo|Demo|Demo|デモ|데모
预览演示|試用示範|Probar demo|Experimentar demo|Essayer la démo|Demo ansehen|Prova la demo|デモを試す|데모 체험
退出演示|結束示範|Salir de la demo|Sair da demonstração|Quitter la démo|Demo beenden|Esci dalla demo|デモを終了|데모 종료
未连接车辆|未連線至車輛|Sin vehículo conectado|Nenhum veículo conectado|Aucun véhicule connecté|Kein Fahrzeug verbunden|Nessun veicolo collegato|車両未接続|연결된 차량 없음
已连接|已連線|Conectado|Conectado|Connecté|Verbunden|Connesso|接続済み|연결됨
正在连接…|正在連線…|Conectando…|Conectando…|Connexion…|Verbindung wird hergestellt…|Connessione in corso…|接続中…|연결 중…
正在连接|正在連線|Conectando|Conectando|Connexion|Verbindung läuft|Connessione|接続中|연결 중
待连接|等待連線|Sin conexión|Sem conexão|Non connecté|Nicht verbunden|Non connesso|未接続|연결 안 됨
连接失败|連線失敗|No se pudo conectar|Falha na conexão|Échec de la connexion|Verbindung fehlgeschlagen|Connessione non riuscita|接続できませんでした|연결에 실패했습니다
重试|重試|Reintentar|Tentar novamente|Réessayer|Erneut versuchen|Riprova|再試行|다시 시도
正在加载…|正在載入…|Cargando…|Carregando…|Chargement…|Wird geladen…|Caricamento…|読み込み中…|불러오는 중…
加载更多记录|載入更多記錄|Cargar más|Carregar mais|Charger plus|Mehr laden|Carica altro|さらに読み込む|더 불러오기
暂无记录|暫無記錄|Sin registros|Sem registros|Aucun enregistrement|Keine Einträge|Nessun dato|記録なし|기록 없음
这个时间范围内还没有数据。|此期間沒有資料。|No hay datos para este período.|Não há dados para este período.|Aucune donnée sur cette période.|Keine Daten für diesen Zeitraum.|Nessun dato per questo periodo.|この期間のデータはありません。|이 기간의 데이터가 없습니다.
未知日期|未知日期|Fecha desconocida|Data desconhecida|Date inconnue|Unbekanntes Datum|Data sconosciuta|日付不明|날짜 알 수 없음
查看详情|查看詳細資料|Ver detalles|Ver detalhes|Voir les détails|Details ansehen|Mostra dettagli|詳細を表示|상세 보기
最近行程|最近行程|Viajes recientes|Viagens recentes|Trajets récents|Letzte Fahrten|Viaggi recenti|最近の走行|최근 주행
全部行程|所有行程|Todos los viajes|Todas as viagens|Tous les trajets|Alle Fahrten|Tutti i viaggi|すべての走行|모든 주행
最近充电|最近充電|Cargas recientes|Recargas recentes|Recharges récentes|Letzte Ladevorgänge|Ricariche recenti|最近の充電|최근 충전
充入电量|充入電量|Energía añadida|Energia adicionada|Énergie ajoutée|Geladene Energie|Energia aggiunta|充電電力量|충전량
充电费用|充電費用|Costo de carga|Custo da recarga|Coût de recharge|Ladekosten|Costo di ricarica|充電料金|충전 비용
累计里程|累計里程|Kilometraje|Quilometragem|Kilométrage|Kilometerstand|Chilometraggio|積算走行距離|누적 주행거리
总里程|總里程|Distancia total|Distância total|Distance totale|Gesamtstrecke|Distanza totale|総走行距離|총 주행거리
驾驶里程|行駛里程|Distancia recorrida|Distância percorrida|Distance parcourue|Fahrstrecke|Distanza percorsa|走行距離|주행거리
平均能耗|平均能耗|Consumo medio|Consumo médio|Consommation moyenne|Ø-Verbrauch|Consumo medio|平均電費|평균 전력 소비
已记录电量|已記錄電量|Carga registrada|Carga registrada|Charge enregistrée|Erfasster Ladestand|Carica registrata|記録された充電率|기록된 충전율
电量|電量|Carga|Carga|Charge|Ladestand|Carica|充電率|충전율
续航|續航|Autonomía|Autonomia|Autonomie|Reichweite|Autonomia|航続距離|주행 가능 거리
电池状态|電池狀態|Estado de la batería|Estado da bateria|État de la batterie|Akkustatus|Stato della batteria|バッテリー状態|배터리 상태
已休眠|已休眠|En reposo|Em repouso|En veille|Im Ruhezustand|In sospensione|スリープ中|절전 중
在线|線上|En línea|Online|En ligne|Online|Online|オンライン|온라인
离线|離線|Sin conexión|Offline|Hors ligne|Offline|Offline|オフライン|오프라인
充电中|充電中|Cargando|Carregando|En charge|Lädt|In carica|充電中|충전 중
行驶中|行駛中|En marcha|Em movimento|En circulation|Unterwegs|In marcia|走行中|주행 중
已锁车|已上鎖|Bloqueado|Travado|Verrouillé|Verriegelt|Bloccato|ロック済み|잠김
未锁车|未上鎖|Desbloqueado|Destravado|Déverrouillé|Entriegelt|Sbloccato|未ロック|잠금 해제
行程详情|行程詳細資料|Detalles del viaje|Detalhes da viagem|Détails du trajet|Fahrtdetails|Dettagli del viaggio|走行の詳細|주행 상세
充电详情|充電詳細資料|Detalles de carga|Detalhes da recarga|Détails de la recharge|Ladedetails|Dettagli della ricarica|充電の詳細|충전 상세
行程地图|行程地圖|Mapa del viaje|Mapa da viagem|Carte du trajet|Fahrtkarte|Mappa del viaggio|走行マップ|주행 지도
开源街道底图（WGS-84 原始坐标直接对齐，免 Key），蓝点为起点、深色点为终点，北向上。支持拖动平移、缩放以及起终点定位；你也可在设置中填写高德 Web Key 切换高德中文底图。|開放街道底圖直接使用 WGS-84 原始座標，無需金鑰。藍點是起點，深色點是終點，北方朝上。可拖動、縮放或跳至起終點；也可在設定中填入高德 Web 金鑰，切換至高德中文底圖。|El mapa abierto usa las coordenadas WGS-84 originales y no requiere clave. El norte está arriba. El punto azul marca el inicio y el oscuro, el final. Puedes mover y ampliar el mapa o saltar a ambos puntos. Para usar el mapa de Amap en chino, añade una clave web en Ajustes.|O mapa aberto usa as coordenadas WGS-84 originais e dispensa chave. O norte fica para cima. O ponto azul indica o início e o escuro, o fim. Você pode mover, ampliar ou ir aos extremos. Para usar o mapa em chinês do Amap, adicione uma chave web nas configurações.|Le fond ouvert utilise les coordonnées WGS-84 d’origine, sans clé. Le nord est en haut. Le point bleu indique le départ et le point foncé, l’arrivée. Déplacez ou zoomez la carte, ou affichez l’une des extrémités. Pour utiliser le fond Amap en chinois, ajoutez une clé Web dans les réglages.|Die offene Karte nutzt die ursprünglichen WGS-84-Koordinaten ohne Schlüssel. Norden ist oben. Blau markiert den Start, dunkel das Ziel. Die Karte lässt sich verschieben und zoomen. Du kannst auch direkt zu Start oder Ziel springen. Für die chinesische Amap-Karte hinterlege einen Webschlüssel in den Einstellungen.|La mappa aperta usa le coordinate WGS-84 originali senza chiave. Il nord è in alto. Il punto blu indica la partenza e quello scuro l’arrivo. Puoi spostare o ingrandire la mappa e andare direttamente ai due punti. Per usare la mappa Amap in cinese, aggiungi una chiave web nelle impostazioni.|オープン地図では元の WGS-84 座標をそのまま使用し、キーは不要です。北が上で、青い点は出発地点、濃い色の点は到着地点です。地図をドラッグして移動したり、拡大・縮小したり、出発地点や到着地点に移動したりできます。設定で高徳の Web サービスキーを入力すると、中国語の高徳地図に切り替えられます。|공개 지도는 원본 WGS-84 좌표를 그대로 사용하며 키가 필요 없습니다. 위쪽은 북쪽이며 파란 점은 출발지, 어두운 점은 도착지입니다. 지도를 이동하거나 확대·축소하고 출발지나 도착지로 이동할 수 있습니다. 설정에서 Amap 웹 키를 입력하면 중국어 Amap 지도를 사용할 수 있습니다.
高德地图底图，蓝点为起点、深色点为终点，北向上。轨迹在本地从 WGS-84 转换到高德 GCJ-02 坐标系后叠加，不修改原始坐标，也不是导航规划路线。|高德底圖北方朝上，藍點是起點，深色點是終點。軌跡在本機由 WGS-84 轉為高德 GCJ-02 後疊加。原始座標不變，這也不是導航規劃路線。|Mapa de Amap con el norte arriba. El punto azul marca el inicio y el oscuro, el final. El trazado se superpone tras convertir localmente de WGS-84 a GCJ-02. Los datos originales no cambian. No es una ruta de navegación.|Mapa do Amap, com o norte para cima. O ponto azul marca o início e o escuro, o fim. O trajeto é sobreposto após a conversão local de WGS-84 para GCJ-02. As coordenadas originais não mudam. Não é uma rota de navegação.|Fond Amap, nord en haut. Le point bleu marque le départ et le point foncé, l’arrivée. Le tracé est superposé après conversion locale de WGS-84 en GCJ-02. Les coordonnées d’origine restent intactes. Il ne s’agit pas d’un itinéraire de navigation.|Amap-Karte mit Norden oben. Blau zeigt den Start, dunkel das Ziel. Die Spur wird lokal von WGS-84 in GCJ-02 umgerechnet und eingeblendet. Die Originalkoordinaten bleiben unverändert. Es ist keine Navigationsroute.|Mappa Amap con il nord in alto. Il punto blu indica la partenza e quello scuro l’arrivo. La traccia viene sovrapposta dopo la conversione locale da WGS-84 a GCJ-02. Le coordinate originali restano invariate. Non è un itinerario di navigazione.|高徳地図は北が上で、青い点は出発地点、濃い色の点は到着地点です。走行軌跡は端末内で WGS-84 から高徳の GCJ-02 に変換して重ねて表示します。元の座標は変更されません。ナビの案内経路ではありません。|Amap 지도의 위쪽은 북쪽이며 파란 점은 출발지, 어두운 점은 도착지입니다. 주행 경로는 기기에서 WGS-84를 GCJ-02로 변환해 표시합니다. 원본 좌표는 그대로이며 내비게이션 경로가 아닙니다.
含动能回收|含動能回收|Incluye regeneración|Inclui regeneração|Récupération incluse|Mit Rekuperation|Include il recupero|回生を含む|회생 제동 포함
覆盖 {0}|覆蓋率 {0}|Cobertura: {0}|Cobertura: {0}|Couverture : {0}|Abdeckung: {0}|Copertura: {0}|カバー率：{0}|데이터 범위: {0}
消耗 {0}%|消耗 {0}%|Consumo: {0} %|Consumo: {0}%|Consommé : {0} %|Verbraucht: {0} %|Consumato: {0}%|消費：{0}%|소모: {0}%
增加 +{0}%|增加 +{0}%|Aumento: +{0} %|Aumento: +{0}%|Hausse : +{0} %|Zunahme: +{0} %|Aumento: +{0}%|増加：+{0}%|증가: +{0}%
均速 {0} km/h|均速 {0} km/h|Media: {0} km/h|Média: {0} km/h|Moyenne : {0} km/h|Ø {0} km/h|Media: {0} km/h|平均：{0} km/h|평균: {0} km/h
完整|完整|Completa|Completa|Complète|Vollständig|Completa|全区間|전체
查看起点|查看起點|Ver inicio|Ver início|Voir le départ|Start anzeigen|Mostra partenza|始点を表示|출발지 보기
查看终点|查看終點|Ver destino|Ver destino|Voir l’arrivée|Ziel anzeigen|Mostra destinazione|終点を表示|도착지 보기
直流快充|直流快充|Carga rápida CC|Recarga rápida CC|Recharge rapide CC|DC-Schnellladen|Ricarica rapida CC|DC 急速充電|DC 급속 충전
交流慢充|交流充電|Carga CA|Recarga CA|Recharge CA|AC-Laden|Ricarica CA|AC 普通充電|AC 완속 충전
全部充电|所有充電|Todas las cargas|Todas as recargas|Toutes les recharges|Alle Ladevorgänge|Tutte le ricariche|すべての充電|모든 충전
充电效率|充電效率|Eficiencia de carga|Eficiência da recarga|Rendement de recharge|Ladeeffizienz|Efficienza di ricarica|充電効率|충전 효율
未记录|未記錄|Sin registro|Não registrado|Non enregistré|Nicht erfasst|Non registrato|記録なし|기록 안 됨
费用未记录|費用未記錄|Costo sin registrar|Custo não registrado|Coût non enregistré|Kosten nicht erfasst|Costo non registrato|料金の記録なし|비용 기록 없음
分钟|分鐘|min|min|min|Min.|min|分|분
小时|小時|h|h|h|Std.|h|時間|시간
Grafana 地址|Grafana 網址|URL de Grafana|URL do Grafana|URL de Grafana|Grafana-URL|URL di Grafana|Grafana の URL|Grafana URL
云服务|雲端服務|Nube|Nuvem|Cloud|Cloud|Cloud|クラウド|클라우드
自建|自架|Servidor propio|Servidor próprio|Auto-hébergé|Selbst gehostet|Self-hosted|セルフホスト|자체 호스팅
认证方式|驗證方式|Autenticación|Autenticação|Authentification|Authentifizierung|Autenticazione|認証方法|인증 방식
账号密码|帳號密碼|Usuario y contraseña|Usuário e senha|Identifiant et mot de passe|Benutzername und Passwort|Nome utente e password|ユーザー名とパスワード|사용자 이름과 비밀번호
免认证|不需驗證|Sin autenticación|Sem autenticação|Sans authentification|Ohne Anmeldung|Senza autenticazione|認証なし|인증 없음
用户名|使用者名稱|Usuario|Usuário|Identifiant|Benutzername|Nome utente|ユーザー名|사용자 이름
密码|密碼|Contraseña|Senha|Mot de passe|Passwort|Password|パスワード|비밀번호
记住此连接|記住此連線|Recordar conexión|Lembrar conexão|Mémoriser la connexion|Verbindung merken|Ricorda connessione|接続を保存|연결 저장
连接 Grafana|連線至 Grafana|Conectar a Grafana|Conectar ao Grafana|Connecter Grafana|Mit Grafana verbinden|Connetti a Grafana|Grafana に接続|Grafana 연결
断开|中斷連線|Desconectar|Desconectar|Déconnecter|Trennen|Disconnetti|切断|연결 해제
云服务地址|雲端服務網址|URL del servicio en la nube|URL do serviço na nuvem|URL du service cloud|Cloud-Dienst-URL|URL del servizio cloud|クラウドサービス URL|클라우드 서비스 URL
服务地址|服務網址|URL del servicio|URL do serviço|URL du service|Dienst-URL|URL del servizio|サービス URL|서비스 URL
访问密钥（API_KEY）|存取金鑰（API_KEY）|Clave de acceso (API_KEY)|Chave de acesso (API_KEY)|Clé d’accès (API_KEY)|Zugriffsschlüssel (API_KEY)|Chiave di accesso (API_KEY)|アクセスキー (API_KEY)|접근 키 (API_KEY)
访问令牌|存取權杖|Token de acceso|Token de acesso|Jeton d’accès|Zugriffstoken|Token di accesso|アクセストークン|액세스 토큰
连接服务|連線至服務|Conectar al servicio|Conectar ao serviço|Connecter le service|Mit Dienst verbinden|Connetti al servizio|サービスに接続|서비스 연결
退出登录|登出|Cerrar sesión|Sair|Se déconnecter|Abmelden|Esci|ログアウト|로그아웃
费用货币|費用幣別|Moneda|Moeda|Devise|Währung|Valuta|通貨|통화
单位与时区|單位與時區|Unidades y zona horaria|Unidades e fuso horário|Unités et fuseau horaire|Einheiten und Zeitzone|Unità e fuso orario|単位とタイムゾーン|단위 및 시간대
保存单价|儲存電價|Guardar tarifa|Salvar tarifa|Enregistrer le tarif|Tarif speichern|Salva tariffa|単価を保存|단가 저장
开源底图|開放地圖底圖|Mapa base abierto|Mapa base aberto|Fond de carte ouvert|Offene Grundkarte|Mappa di base aperta|オープンな地図|공개 지도
高德地图|高德地圖|Amap|Amap|Amap|Amap|Amap|高徳地図|Amap
隐私政策与数据说明|隱私權政策與資料說明|Privacidad y datos|Privacidade e dados|Confidentialité et données|Datenschutz und Daten|Privacy e dati|プライバシーとデータ|개인정보 및 데이터
我知道了|我知道了|Listo|Concluído|Terminé|Fertig|Fine|完了|완료
检查更新|檢查更新|Buscar actualizaciones|Verificar atualizações|Rechercher des mises à jour|Nach Updates suchen|Cerca aggiornamenti|更新を確認|업데이트 확인
开启|開啟|Activado|Ativado|Activé|Ein|Attivo|オン|켜기
关闭|關閉|Desactivado|Desativado|Désactivé|Aus|Disattivo|オフ|끄기
家|家|Casa|Casa|Domicile|Zuhause|Casa|自宅|집
公司|公司|Oficina|Escritório|Bureau|Büro|Ufficio|職場|직장
正在连接数据源|正在連線至資料來源|Conectando a la fuente|Conectando à fonte|Connexion à la source|Datenquelle wird verbunden|Connessione alla fonte|データソースに接続中|데이터 소스에 연결 중
正在读取车辆数据|正在讀取車輛資料|Cargando datos del vehículo|Carregando dados do veículo|Chargement des données du véhicule|Fahrzeugdaten werden geladen|Caricamento dati del veicolo|車両データを読み込み中|차량 데이터 불러오는 중
检查连接|檢查連線|Revisar conexión|Verificar conexão|Vérifier la connexion|Verbindung prüfen|Verifica connessione|接続を確認|연결 확인
还没有车辆|尚無車輛|Aún no hay vehículos|Ainda não há veículos|Aucun véhicule pour le moment|Noch keine Fahrzeuge|Nessun veicolo disponibile|車両がまだありません|차량이 아직 없습니다
数据已刷新|已重新整理資料|Datos actualizados|Dados atualizados|Données actualisées|Daten aktualisiert|Dati aggiornati|データを更新しました|데이터를 새로고침했습니다
演示数据已刷新|已重新整理示範資料|Datos de ejemplo actualizados|Dados de exemplo atualizados|Données de démo actualisées|Demodaten aktualisiert|Dati demo aggiornati|サンプルデータを更新しました|샘플 데이터를 새로고침했습니다
演示模式 · 未连接车辆|示範模式 · 未連線至車輛|Modo demo · Sin vehículo conectado|Modo demo · Sem veículo conectado|Mode démo · Aucun véhicule connecté|Demomodus · Kein Fahrzeug verbunden|Modalità demo · Nessun veicolo collegato|デモモード · 車両未接続|데모 모드 · 연결된 차량 없음
近 30 天行程总数|近 30 天行程數|Viajes · 30 días|Viagens · 30 dias|Trajets · 30 j|Fahrten · 30 Tage|Viaggi · 30 gg|走行回数 · 30日間|주행 횟수 · 30일
近 30 天总里程|近 30 天總里程|Distancia · 30 días|Distância · 30 dias|Distance · 30 j|Strecke · 30 Tage|Distanza · 30 gg|走行距離 · 30日間|주행거리 · 30일
近 {0} 天平均能耗|近 {0} 天平均能耗|Consumo medio en {0} días|Consumo médio em {0} dias|Conso. moyenne sur {0} jours|Ø-Verbrauch in {0} Tagen|Consumo medio in {0} giorni|過去 {0} 日間の平均電費|최근 {0}일 평균 전력 소비
km 续航|km 續航|km de autonomía|km de autonomia|km d’autonomie|km Reichweite|km di autonomia|km 航続距離|km 주행 가능
里程表读数|里程表讀數|Lectura del odómetro|Leitura do hodômetro|Relevé du compteur|Kilometerstand|Lettura del contachilometri|オドメーター値|주행거리계 값
车内外温度|車內外溫度|Temperatura|Temperatura|Température|Temperatur|Temperatura|車内・車外温度|실내외 온도
内|內|Int.|Int.|Int.|Innen|Int.|車内|실내
° · 外|° · 外|° · Ext.|° · Ext.|° · Ext.|° · Außen|° · Est.|° · 車外|° · 실외
胎压 {0}|胎壓 {0}|Presión {0}|Pressão {0}|Pression {0}|Reifendruck {0}|Pressione {0}|タイヤ空気圧 {0}|타이어 공기압 {0}
暂无位置|暫無位置|Ubicación no disponible|Localização indisponível|Position indisponible|Kein Standort|Posizione non disponibile|位置情報なし|위치 정보 없음
{0} 次 · 近 {1} 天|{0} 次 · 近 {1} 天|{0} viajes · últimos {1} días|{0} viagens · últimos {1} dias|{0} trajets · {1} derniers jours|{0} Fahrten · letzte {1} Tage|{0} viaggi · ultimi {1} giorni|過去 {1} 日間に {0} 回|최근 {1}일 · {0}회
{0} 次充电|{0} 次充電|{0} cargas|{0} recargas|{0} recharges|{0} Ladevorgänge|{0} ricariche|充電 {0} 回|충전 {0}회
本次费用|本次費用|Costo de esta carga|Custo da sessão|Coût de la recharge|Kosten dieses Ladevorgangs|Costo della sessione|今回の料金|이번 비용
已记录合计|已記錄合計|Total registrado|Total registrado|Total enregistré|Erfasste Summe|Totale registrato|記録済み合計|기록된 합계
按时间|依時間|Más recientes|Mais recentes|Plus récents|Neueste|Più recenti|新しい順|최신순
最长里程|最長里程|Mayor distancia|Maior distância|Plus longue distance|Längste Strecke|Distanza maggiore|距離が長い順|거리순
最高能耗|最高能耗|Mayor consumo|Maior consumo|Consommation maximale|Höchster Verbrauch|Consumo maggiore|消費が多い順|소비량순
充电总费用|充電總費用|Costo total de carga|Custo total de recarga|Coût total des recharges|Gesamte Ladekosten|Costo totale di ricarica|充電料金合計|총 충전 비용
综合均价|綜合均價|Tarifa media|Tarifa média|Tarif moyen|Durchschnittspreis|Tariffa media|平均単価|평균 단가
充电时长|充電時間|Duración de carga|Duração da recarga|Durée de recharge|Ladedauer|Durata della ricarica|充電時間|충전 시간
充电功率|充電功率|Potencia de carga|Potência de recarga|Puissance de recharge|Ladeleistung|Potenza di ricarica|充電電力|충전 전력
充电曲线|充電曲線|Gráfica de carga|Gráfico de recarga|Courbe de recharge|Ladekurve|Grafico di ricarica|充電グラフ|충전 그래프
电池曲线|電池曲線|Gráficas de batería|Gráficos da bateria|Courbes de batterie|Akkudiagramme|Grafici della batteria|バッテリーグラフ|배터리 그래프
电量变化|電量變化|Variación de carga|Variação da carga|Variation de charge|Ladestandsänderung|Variazione della carica|充電率の変化|충전율 변화
续航变化|續航變化|Variación de autonomía|Variação da autonomia|Variation d’autonomie|Reichweitenänderung|Variazione dell’autonomia|航続距離の変化|주행 가능 거리 변화
车速|車速|Velocidad|Velocidade|Vitesse|Geschwindigkeit|Velocità|速度|속도
最高车速|最高車速|Velocidad máxima|Velocidade máxima|Vitesse maximale|Höchstgeschwindigkeit|Velocità massima|最高速度|최고 속도
净耗电量|淨耗電量|Energía neta|Energia líquida|Énergie nette|Nettoenergie|Energia netta|正味消費電力量|순소비 전력량
动能回收|動能回收|Regeneración|Regeneração|Récupération d’énergie|Rekuperation|Rigenerazione|回生|회생 제동
满电估算|滿電估算|Estimación al 100 %|Estimativa a 100%|Estimation à 100 %|Schätzung bei 100 %|Stima al 100%|満充電時の推定|완충 추정치
历史峰值|歷史峰值|Máximo histórico|Máximo histórico|Pic historique|Historischer Höchstwert|Massimo storico|過去最高値|역대 최고치
快慢充结构|快慢充佔比|Proporción CA/CC|Proporção CA/CC|Répartition CA/CC|AC/DC-Anteile|Ripartizione CA/CC|普通・急速充電の割合|완속·급속 비율
充放电能效|充放電能效|Eficiencia energética|Eficiência energética|Efficacité énergétique|Energieeffizienz|Efficienza energetica|エネルギー効率|에너지 효율
常用充电区间|常用充電範圍|Rango de carga habitual|Faixa de recarga habitual|Plage de recharge habituelle|Typischer Ladebereich|Intervallo di ricarica abituale|通常の充電範囲|일반 충전 범위
平均驾驶能耗|平均行駛能耗|Consumo medio al conducir|Consumo médio ao dirigir|Consommation moyenne en conduite|Ø-Fahrverbrauch|Consumo medio di guida|平均走行電費|평균 주행 전력 소비
充入 / 电网用电|充入 / 電網用電|Energía añadida / de la red|Energia adicionada / da rede|Énergie ajoutée / du réseau|Geladen / Netzbezug|Energia aggiunta / dalla rete|充電量 / 系統電力|충전량 / 전력망 사용량
满电额定续航趋势|滿電額定續航趨勢|Tendencia de autonomía al 100 %|Tendência de autonomia a 100%|Tendance d’autonomie à 100 %|Reichweitenverlauf bei 100 %|Andamento autonomia al 100%|満充電時の航続距離の推移|완충 주행 가능 거리 추이
四轮胎压与车辆硬件|四輪胎壓與車輛硬體|Presión y datos del vehículo|Pressão dos pneus e dados do veículo|Pression et matériel du véhicule|Reifendruck und Fahrzeugdaten|Pressione e dati del veicolo|タイヤ空気圧と車両情報|타이어 공기압 및 차량 정보
左前|左前|Del. izq.|Dianteiro esq.|Avant gauche|Vorne links|Ant. sin.|左前|앞 왼쪽
右前|右前|Del. der.|Dianteiro dir.|Avant droit|Vorne rechts|Ant. des.|右前|앞 오른쪽
左后|左後|Tras. izq.|Traseiro esq.|Arrière gauche|Hinten links|Post. sin.|左後|뒤 왼쪽
右后|右後|Tras. der.|Traseiro dir.|Arrière droit|Hinten rechts|Post. des.|右後|뒤 오른쪽
暂无充电记录|暫無充電記錄|Sin registros de carga|Sem registros de recarga|Aucune recharge enregistrée|Keine Ladevorgänge|Nessuna ricarica registrata|充電記録なし|충전 기록 없음
显示完整行程|顯示完整行程|Mostrar todo el recorrido|Mostrar trajeto completo|Afficher tout le trajet|Ganze Fahrt anzeigen|Mostra tutto il percorso|走行全体を表示|전체 경로 보기
放大地图|放大地圖|Acercar mapa|Ampliar mapa|Agrandir la carte|Karte vergrößern|Ingrandisci mappa|地図を拡大|지도 확대
缩小地图|縮小地圖|Alejar mapa|Reduzir mapa|Réduire la carte|Karte verkleinern|Riduci mappa|地図を縮小|지도 축소
登录方式|登入方式|Método de acceso|Método de login|Méthode de connexion|Anmeldemethode|Metodo di accesso|ログイン方法|로그인 방식
账号|帳號|Cuenta|Conta|Compte|Konto|Account|アカウント|계정
邮箱或手机号|電子郵件或手機號碼|Correo o teléfono|E-mail ou telefone|E-mail ou téléphone|E-Mail oder Telefonnummer|E-mail o telefono|メールまたは電話番号|이메일 또는 전화번호
登录密码|登入密碼|Contraseña|Senha|Mot de passe|Passwort|Password|ログインパスワード|로그인 비밀번호
保持登录状态|保持登入狀態|Mantener sesión|Manter sessão|Rester connecté|Angemeldet bleiben|Resta connesso|ログイン状態を保持|로그인 상태 유지
登录云服务|登入雲端服務|Iniciar sesión en la nube|Entrar no serviço na nuvem|Se connecter au cloud|Beim Cloud-Dienst anmelden|Accedi al cloud|クラウドにログイン|클라우드 로그인
更新连接|更新連線|Actualizar conexión|Atualizar conexão|Mettre à jour la connexion|Verbindung ändern|Aggiorna connessione|接続を更新|연결 업데이트
填入当前地址|填入目前網址|Usar dirección actual|Usar endereço atual|Utiliser l’adresse actuelle|Aktuelle Adresse verwenden|Usa indirizzo corrente|現在のアドレスを使う|현재 주소 사용
行程底图|行程底圖|Mapa base|Mapa base|Fond de carte|Grundkarte|Mappa di base|走行の背景地図|주행 배경 지도
底图风格|底圖樣式|Estilo del mapa|Estilo do mapa|Style de carte|Kartenstil|Stile della mappa|地図スタイル|지도 스타일
满电额定续航 km|滿電額定續航（km）|Autonomía al 100 % (km)|Autonomia a 100% (km)|Autonomie à 100 % (km)|Reichweite bei 100 % (km)|Autonomia al 100% (km)|満充電時の航続距離（km）|완충 주행거리 (km)
哨兵未知|哨兵狀態未知|Estado Centinela desconocido|Estado Sentinela desconhecido|État Sentinelle inconnu|Wächterstatus unbekannt|Stato Sentinella sconosciuto|セントリー状態不明|감시 모드 상태 알 수 없음
哨兵已开|哨兵已開|Centinela activado|Sentinela ativado|Sentinelle activée|Wächter an|Sentinella attiva|セントリーオン|감시 모드 켬
锁车未知|鎖車狀態未知|Estado de cierre desconocido|Estado da trava desconhecido|Verrouillage inconnu|Verriegelung unbekannt|Blocco sconosciuto|ロック状態不明|잠금 상태 알 수 없음
含 {0} 次估算|含 {0} 次估算|Estimaciones: {0}|Estimativas: {0}|Estimations : {0}|Schätzungen: {0}|Stime: {0}|推定 {0} 件を含む|추정 {0}건 포함
{0} 次缺失|缺少 {0} 次|Sin datos: {0}|Sem dados: {0}|Manquants : {0}|Fehlend: {0}|Mancanti: {0}|欠損 {0} 件|누락 {0}건
高德 Web 服务 Key 应为 32 位字母与数字组合|高德 Web 金鑰應為 32 個英數字元|La clave de Amap debe tener 32 caracteres alfanuméricos.|A chave do Amap deve ter 32 caracteres alfanuméricos.|La clé Amap doit compter 32 caractères alphanumériques.|Der Amap-Schlüssel muss aus 32 Buchstaben oder Ziffern bestehen.|La chiave Amap deve avere 32 caratteri alfanumerici.|高徳キーは英数字32文字で入力してください。|Amap 키는 영문과 숫자 32자여야 합니다.
先用内置演示车辆完整体验概览、行程地图与电池统计|使用內建示範車輛體驗概覽、行程地圖及電池統計|Explora el resumen, los mapas y las estadísticas de batería con datos de ejemplo.|Explore o painel, os mapas e as estatísticas da bateria com dados de exemplo.|Explorez l’aperçu, les cartes et les statistiques de batterie avec des données de démo.|Erkunde Übersicht, Fahrkarten und Akkustatistiken mit Demodaten.|Esplora il riepilogo, le mappe e le statistiche della batteria con dati di esempio.|デモ車両で概要、走行地図、バッテリー統計を試せます。|예시 데이터로 개요, 주행 지도, 배터리 통계를 살펴보세요.
暂未部署数据源？|還沒有資料來源？|¿Aún no tienes una fuente de datos?|Ainda não tem uma fonte de dados?|Pas encore de source de données ?|Noch keine Datenquelle?|Non hai ancora una fonte dati?|データソースがまだありませんか？|아직 데이터 소스가 없나요?
网页预览|網頁預覽|Vista web|Prévia web|Aperçu Web|Webvorschau|Anteprima Web|ウェブプレビュー|웹 미리보기
演示预览模式|示範預覽|Vista de demostración|Prévia de demonstração|Aperçu démo|Demovorschau|Anteprima demo|デモプレビュー|데모 미리보기
演示预览|示範預覽|Vista de demostración|Prévia de demonstração|Aperçu démo|Demovorschau|Anteprima demo|デモプレビュー|데모 미리보기
离线体验中|離線體驗中|Vista sin conexión|Prévia offline|Aperçu hors ligne|Offline-Vorschau|Anteprima offline|オフラインプレビュー|오프라인 미리보기
正在浏览离线演示数据|正在瀏覽離線示範資料|Viendo datos de demostración sin conexión|Visualizando dados de exemplo offline|Consultation des données de démo hors ligne|Offline-Demodaten werden angezeigt|Stai visualizzando dati demo offline|オフラインのデモデータを表示しています|오프라인 데모 데이터를 보고 있습니다
随时可连接你自己的服务，或退出演示模式|隨時可連線至自己的服務，或退出示範模式|Conecta tu propio servicio o sal de la demo en cualquier momento.|Conecte seu serviço ou saia do modo de demonstração a qualquer momento.|Connectez votre service ou quittez le mode démo à tout moment.|Du kannst jederzeit deinen Dienst verbinden oder den Demomodus verlassen.|Puoi collegare il tuo servizio o uscire dalla demo in qualsiasi momento.|いつでも独自のサービスに接続するか、デモを終了できます。|언제든지 자체 서비스에 연결하거나 데모를 종료할 수 있습니다.
云服务地址（留空默认 {0}）|雲端服務網址（留空時使用 {0}）|URL del servicio en la nube (predeterminada: {0})|URL do serviço na nuvem (padrão: {0})|URL du service cloud (par défaut : {0})|Cloud-URL (Standard: {0})|URL del servizio cloud (predefinito: {0})|クラウドサービスURL（空欄時は {0}）|클라우드 서비스 URL (기본값: {0})
服务器 .env 中的 API_KEY|伺服器 .env 中的 API_KEY|API_KEY del archivo .env del servidor|API_KEY do arquivo .env do servidor|API_KEY du fichier .env du serveur|API_KEY aus der .env-Datei des Servers|API_KEY dal file .env del server|サーバーの .env にある API_KEY|서버 .env 파일의 API_KEY
只读查询 · 不控车、不读取 Tesla 令牌|唯讀查詢 · 不操控車輛或讀取 Tesla 權杖|Solo lectura. Sin control remoto ni acceso a tokens de Tesla.|Somente leitura. Sem controle remoto nem acesso a tokens da Tesla.|Lecture seule. Aucune commande à distance ni lecture des jetons Tesla.|Nur Lesezugriff. Keine Fernsteuerung und kein Zugriff auf Tesla-Token.|Sola lettura. Nessun controllo remoto o accesso ai token Tesla.|読み取り専用。車両の遠隔操作や Tesla トークンの読み取りは行いません。|읽기 전용입니다. 차량을 원격 제어하거나 Tesla 토큰을 읽지 않습니다.
高德 Web 服务 Key（选填）|高德 Web 服務金鑰（選填）|Clave web de Amap (opcional)|Chave web do Amap (opcional)|Clé Web Amap (facultative)|Amap-Webschlüssel (optional)|Chiave web Amap (facoltativa)|高徳 Web キー（任意）|Amap 웹 키(선택)
填写 32 位高德 Web 服务 Key|輸入 32 字元的高德 Web 金鑰|Clave de 32 caracteres|Chave de 32 caracteres|Clé de 32 caractères|Schlüssel mit 32 Zeichen|Chiave di 32 caratteri|32 文字のキー|32자 키
仅存本机 · 需高德「Web 服务」类型 Key|只儲存在此裝置，須使用高德「Web 服務」金鑰。|Se guarda en este dispositivo. Usa una clave de tipo Web Service de Amap.|Armazenada neste dispositivo. Use uma chave do tipo Web Service do Amap.|Stockée sur cet appareil. Utilisez une clé Amap de type Web Service.|Lokal gespeichert. Verwende einen Amap-Schlüssel vom Typ Web Service.|Salvata su questo dispositivo. Usa una chiave Amap di tipo Web Service.|この端末に保存されます。高徳の「Web サービス」キーを使用してください。|이 기기에 저장됩니다. Amap Web Service 유형의 키를 사용하세요.
已清除本地高德 Key，地图使用开源底图|已清除本機高德金鑰，目前使用開放底圖。|Clave de Amap borrada. Se usa un mapa base abierto.|Chave do Amap removida. Agora é usado um mapa base aberto.|Clé Amap effacée. Le fond de carte est désormais ouvert.|Amap-Schlüssel gelöscht. Eine offene Karte wird verwendet.|Chiave Amap rimossa. Ora è in uso una mappa di base aperta.|高徳キーを削除しました。オープン地図を使用します。|Amap 키를 지웠습니다. 공개 지도를 사용합니다.
已关闭费用估算|已關閉費用估算|Estimación de costos desactivada|Estimativa de custos desativada|Estimation des coûts désactivée|Kostenschätzung deaktiviert|Stima dei costi disattivata|料金の見積もりをオフにしました|비용 추정을 껐습니다
如 0.56，留空关闭补算|例如 0.56，留空停用估算|Ej. 0.56; en blanco para desactivar|Ex.: 0,56; vazio para desativar|Ex. 0,56 ; vide pour désactiver|Z. B. 0,56; leer zum Abschalten|Es. 0,56; vuoto per disattivare|例：0.56（空欄で無効）|예: 0.56 (비우면 끔)
仅补算未记录费用的充电，不修改原数据|僅估算未記錄費用的充電，原始資料維持不變。|Estima el costo de las cargas sin precio registrado. Los datos originales se conservan.|Estima o custo de recargas sem preço registrado. Os dados originais são preservados.|Estime le coût des recharges sans tarif enregistré. Les données d’origine sont conservées.|Schätzt Kosten für Ladevorgänge ohne gespeicherten Preis. Die Originaldaten bleiben erhalten.|Stima i costi delle ricariche senza prezzo registrato. I dati originali restano invariati.|料金の記録がない充電だけを見積もります。元のデータは変更しません。|요금이 기록되지 않은 충전만 추정합니다. 원본 데이터는 유지됩니다.
按 {0} 条完整记录计算{1}{2}|依 {0} 筆完整紀錄計算{1}{2}|Registros completos: {0}{1}{2}|Registros completos: {0}{1}{2}|Relevés complets : {0}{1}{2}|Vollständige Datensätze: {0}{1}{2}|Registrazioni complete: {0}{1}{2}|完全な記録 {0} 件から算出{1}{2}|완전한 기록 {0}개 기준{1}{2}
 · {0} 条暂未计入| · 未計入 {0} 筆| · Excluidos: {0}| · Excluídos: {0}| · Exclus : {0}| · Ausgeschlossen: {0}| · Esclusi: {0}| · 除外 {0} 件| · {0}개 제외
 · 含功率估算| · 含功率估算| · Incluye estimaciones de potencia| · Inclui estimativas de potência| · Inclut les estimations par puissance| · Mit Leistungsschätzungen| · Include stime da potenza| · 電力による推定を含む| · 전력 기반 추정 포함
演示记录|示範紀錄|Lectura de muestra|Leitura de exemplo|Relevé de démo|Demomessung|Lettura di esempio|デモ記録|데모 측정값
加热|加熱|Calefacción|Aquecimento|Chauffage|Heizung|Riscaldamento|加熱|가열
均|平均|Prom.|Média|Moy.|Ø|Media|平均|평균
电网|電網|Red|Rede|Réseau|Netz|Rete|電力網|전력망
效率|效率|Eficiencia|Eficiência|Rendement|Effizienz|Efficienza|効率|효율
电网用电|電網用電|Energía de red|Energia da rede|Énergie du réseau|Netzenergie|Energia di rete|電力網からの電力量|전력망 전력량
电池实收|電池實收|En la batería|Na bateria|Dans la batterie|In den Akku|Nella batteria|バッテリーに充電|배터리 유입량
平均功率|平均功率|Potencia media|Potência média|Puissance moyenne|Ø-Leistung|Potenza media|平均電力|평균 전력
已记录|已記錄|Registrado|Registrado|Enregistré|Erfasst|Registrato|記録済み|기록됨
折合单价|換算單價|Tarifa efectiva|Tarifa efetiva|Tarif effectif|Effektiver Preis|Tariffa effettiva|実質単価|실질 단가
按充入折算|按充入電量換算|Según energía añadida|Pela energia adicionada|Selon l’énergie ajoutée|Nach geladener Energie|In base all’energia aggiunta|充電量に基づく|충전량 기준
按充入电量折算|按充入電量換算|Según energía añadida|Pela energia adicionada|Selon l’énergie ajoutée|Nach geladener Energie|In base all’energia aggiunta|充電量に基づく|충전량 기준
峰值比|峰值比|Del máximo|Do pico|Du maximum|Vom Höchstwert|Del picco|ピーク比|최고치 대비
80% 推荐|建議 80%|80 % recomendado|80% recomendado|80 % conseillé|80 % empfohlen|80% consigliato|推奨 80%|권장 80%
km 额定|km 額定|km nominales|km nominais|km nominaux|km Nennreichweite|km nominali|km 定格|km 정격
哨兵 / 锁车|哨兵 / 鎖車|Centinela / cierre|Sentinela / travas|Sentinelle / verrouillage|Wächter / Verriegelung|Sentinella / blocco|セントリー / ロック|감시 / 잠금
车内 / 车外温度|車內 / 車外溫度|Temperatura interior / exterior|Temperatura interna / externa|Température intérieure / extérieure|Innen- / Außentemperatur|Temperatura interna / esterna|車内 / 車外温度|실내 / 실외 온도
哨兵关闭|哨兵關閉|Centinela desactivado|Sentinela desativado|Sentinelle désactivée|Wächter aus|Sentinella disattivata|セントリーオフ|감시 모드 끔
次|次|reg.|reg.|relevés|Eintr.|reg.|回|회
满电额定续航估算|滿電額定續航估算|Autonomía nominal estimada al 100 %|Autonomia nominal estimada a 100%|Autonomie nominale estimée à 100 %|Geschätzte Nennreichweite bei 100 %|Autonomia nominale stimata al 100%|満充電時の推定定格航続距離|완충 시 정격 주행거리 추정
TeslaMate 开源项目 ↗|TeslaMate 開放原始碼專案 ↗|Proyecto de código abierto TeslaMate ↗|Projeto de código aberto TeslaMate ↗|Projet libre TeslaMate ↗|Open-Source-Projekt TeslaMate ↗|Progetto open source TeslaMate ↗|TeslaMate オープンソースプロジェクト ↗|TeslaMate 오픈 소스 프로젝트 ↗
关闭隐私政策|關閉隱私權政策|Cerrar política de privacidad|Fechar política de privacidade|Fermer la politique de confidentialité|Datenschutzerklärung schließen|Chiudi informativa sulla privacy|プライバシーポリシーを閉じる|개인정보 처리방침 닫기
隐私与安全声明|隱私與安全聲明|Privacidad y seguridad|Privacidade e segurança|Confidentialité et sécurité|Datenschutz und Sicherheit|Privacy e sicurezza|プライバシーと安全性|개인정보 보호 및 보안
TMate 隐私政策|TMate 隱私權政策|Política de privacidad de TMate|Política de privacidade do TMate|Politique de confidentialité de TMate|TMate-Datenschutzerklärung|Informativa sulla privacy di TMate|TMate プライバシーポリシー|TMate 개인정보 처리방침
1. 广告与追踪|1. 廣告與追蹤|1. Publicidad y seguimiento|1. Publicidade e rastreamento|1. Publicité et suivi|1. Werbung und Tracking|1. Pubblicità e tracciamento|1. 広告とトラッキング|1. 광고 및 추적
2. 只读直连与本地凭证存储|2. 唯讀直連與本機憑證儲存|2. Solo lectura y credenciales locales|2. Somente leitura e credenciais locais|2. Lecture seule et identifiants locaux|2. Lesezugriff und lokale Zugangsdaten|2. Sola lettura e credenziali locali|2. 読み取り専用接続と端末内の認証情報|2. 읽기 전용 연결 및 로컬 인증 정보
3. 第三方地图底图服务|3. 第三方地圖底圖服務|3. Mapas de terceros|3. Mapas de terceiros|3. Cartes tierces|3. Karten von Drittanbietern|3. Mappe di terze parti|3. 第三者の地図サービス|3. 타사 지도 서비스
4. 数据清除与控制权|4. 資料清除與控制權|4. Eliminación y control de datos|4. Exclusão e controle de dados|4. Suppression et contrôle des données|4. Datenlöschung und Kontrolle|4. Eliminazione e controllo dei dati|4. データの削除と管理|4. 데이터 삭제 및 관리
5. 独立第三方免责声明|5. 獨立第三方免責聲明|5. Aplicación independiente|5. Aplicativo independente|5. Application indépendante|5. Unabhängige Drittanbieter-App|5. App indipendente|5. 独立した第三者アプリ|5. 독립 타사 앱
待连接数据源|等待連線至資料來源|Esperando una fuente de datos|Aguardando uma fonte de dados|En attente d’une source de données|Warten auf eine Datenquelle|In attesa di una fonte dati|データソースへの接続待ち|데이터 소스 연결 대기 중
近 {0} 天暂无充电记录|近 {0} 天沒有充電紀錄|Sin cargas en los últimos {0} días|Sem recargas nos últimos {0} dias|Aucune recharge sur les {0} derniers jours|Keine Ladevorgänge in den letzten {0} Tagen|Nessuna ricarica negli ultimi {0} giorni|過去 {0} 日間の充電記録なし|최근 {0}일 충전 기록 없음
效率 {0}%|效率 {0}%|Eficiencia: {0}%|Eficiência: {0}%|Rendement : {0} %|Effizienz: {0} %|Efficienza: {0}%|効率 {0}%|효율 {0}%
含损耗|含損耗|Incluye pérdidas|Inclui perdas|Pertes incluses|Mit Verlusten|Perdite incluse|損失込み|손실 포함
已配置 32 位 Key（留空保存可清除）|已設定金鑰（儲存空白以清除）|Clave guardada; guarda vacío para borrarla|Chave salva; salve em branco para removê-la|Clé enregistrée. Enregistrez vide pour la supprimer.|Schlüssel gesetzt. Leer speichern zum Löschen.|Chiave salvata. Salva vuoto per rimuoverla.|キー設定済み（空欄で保存すると削除）|키 설정됨(비워서 저장하면 삭제)
已清除并切回开源底图|已清除並切回開放底圖|Clave borrada. Mapa abierto activo.|Chave removida. Mapa aberto ativo.|Clé effacée. Fond ouvert actif.|Schlüssel gelöscht. Offene Karte aktiv.|Chiave rimossa. Mappa aperta attiva.|キーを削除し、オープン地図に切り替えました。|키를 지우고 공개 지도로 전환했습니다.
已保存：{0} {1} / kWh|已儲存：{0} {1} / kWh|Guardado: {0} {1}/kWh|Salvo: {0} {1}/kWh|Enregistré : {0} {1}/kWh|Gespeichert: {0} {1}/kWh|Salvato: {0} {1}/kWh|保存済み：{0} {1}/kWh|저장됨: {0} {1}/kWh
离线演示预览 · 未连接车辆|離線示範預覽 · 未連線車輛|Vista sin conexión · Sin vehículo conectado|Prévia offline · Nenhum veículo conectado|Aperçu hors ligne · Aucun véhicule connecté|Offline-Vorschau · Kein Fahrzeug verbunden|Anteprima offline · Nessun veicolo connesso|オフラインプレビュー · 車両未接続|오프라인 미리보기 · 연결된 차량 없음
TMate · 等待连接数据源|TMate · 等待連線至資料來源|TMate · Esperando una fuente de datos|TMate · Aguardando uma fonte de dados|TMate · En attente d’une source de données|TMate · Warten auf eine Datenquelle|TMate · In attesa di una fonte dati|TMate · データソースへの接続待ち|TMate · 데이터 소스 연결 대기 중
{0}说明|{0}說明|Acerca de: {0}|Sobre: {0}|À propos de : {0}|Info zu: {0}|Informazioni su: {0}|{0}の説明|{0} 설명
使用充电结束电量 ≥ 50% 的记录按比例换算。这不是电池健康检测结果，温度、BMS 校准和充电结束电量都会影响估算，短期波动不能直接判断衰减。|以充電結束電量 ≥ 50% 的紀錄按比例推算。這並非電池健康檢測。溫度、BMS 校準及結束電量都會影響估算，短期波動不能直接用來判斷衰減。|Se extrapola de cargas que terminan al 50 % o más. No es una prueba de salud de la batería. La temperatura, la calibración del BMS y el nivel final influyen. Los cambios breves no indican por sí solos degradación.|Extrapolado de recargas que terminam com 50% ou mais. Não é um teste de saúde da bateria. Temperatura, calibração do BMS e nível final afetam a estimativa. Variações breves não indicam degradação por si só.|L’estimation est extrapolée des recharges terminées à 50 % ou plus. Ce n’est pas un test de santé de la batterie. La température, l’étalonnage du BMS et le niveau final influent sur le résultat. Les variations à court terme ne suffisent pas à conclure à une dégradation.|Die Schätzung wird aus Ladevorgängen mit mindestens 50 % Endladestand hochgerechnet. Sie ist kein Batteriezustandstest. Temperatur, BMS-Kalibrierung und Endladestand beeinflussen den Wert. Kurzfristige Schwankungen belegen keine Alterung.|La stima è ricavata dalle ricariche concluse almeno al 50%. Non è un test di salute della batteria. Temperatura, calibrazione del BMS e carica finale influiscono sul risultato. Le variazioni brevi non indicano da sole un degrado.|終了時の充電率が50%以上の記録から比例換算します。バッテリーの健全性を診断するものではありません。温度、BMSの校正、終了時の充電率が推定値に影響し、短期的な変動だけでは劣化を判断できません。|종료 시 충전량이 50% 이상인 기록에서 비례 추정합니다. 배터리 상태 검사 결과가 아닙니다. 온도, BMS 보정 및 종료 충전량이 추정에 영향을 주며 단기 변동만으로 열화를 판단할 수 없습니다.
按能耗估算完整的行程计算：净耗电合计 ÷ 对应行程里程合计 × 100，不是各次能耗的简单平均。 优先使用 TeslaMate 的额定续航与能耗系数；缺少时采用与行程详情相同的功率积分。存在功率缺口的片段不参与全程平均，0 和负净耗电保留。 顶部行程数和总里程始终统计近 30 天的全部已完成行程，不受这里的时间筛选或列表分页影响。|以估算完整的行程計算：淨耗電總和 ÷ 對應里程總和 × 100。優先使用 TeslaMate 的額定續航和能耗係數，否則如行程詳情一樣對功率積分。功率缺漏的片段不計入全程平均，零和負值保留。頂部固定統計近 30 天的全部已完成行程，不受篩選或分頁影響。|Divide la energía neta total entre la distancia total de los viajes con estimación completa y multiplica por 100. Se priorizan la autonomía nominal y el factor de consumo de TeslaMate. Si faltan, se integra la potencia como en el detalle del viaje. Se excluyen los tramos sin datos de potencia y se conservan los valores cero y negativos. El resumen superior siempre incluye todos los viajes completados en los últimos 30 días, sin importar el filtro o la página.|Divide a energia líquida total pela distância total das viagens com estimativa completa e multiplica por 100. Prioriza a autonomia nominal e o fator de consumo do TeslaMate. Na falta deles, integra a potência como nos detalhes. Trechos sem dados de potência ficam de fora; valores zero e negativos são mantidos. O resumo do topo sempre cobre todas as viagens concluídas nos últimos 30 dias, independentemente do filtro ou da página.|L’énergie nette totale des trajets dont l’estimation est complète est divisée par leur distance totale, puis multipliée par 100. L’autonomie nominale et le facteur de consommation TeslaMate sont prioritaires. À défaut, la puissance est intégrée comme dans le détail du trajet. Les segments sans données de puissance sont exclus. Les valeurs nulles ou négatives sont conservées. Le résumé supérieur couvre tous les trajets terminés sur les 30 derniers jours, quel que soit le filtre ou la page.|Die Summe der Nettoenergie wird durch die Gesamtstrecke der Fahrten mit vollständiger Schätzung geteilt und mit 100 multipliziert. Nennreichweite und Verbrauchsfaktor von TeslaMate haben Vorrang. Fehlen sie, wird die Leistung wie in den Fahrtdetails integriert. Abschnitte mit fehlenden Leistungsdaten werden ausgeschlossen. Null und negative Werte bleiben erhalten. Die Übersicht oben umfasst alle abgeschlossenen Fahrten der letzten 30 Tage, unabhängig von Filter und Seite.|L’energia netta totale viene divisa per la distanza totale dei viaggi con stime complete e moltiplicata per 100. Hanno precedenza l’autonomia nominale e il fattore di consumo di TeslaMate. Se mancanti, si integra la potenza come nei dettagli. I tratti senza dati di potenza sono esclusi. I valori zero e negativi restano inclusi. Il riepilogo in alto copre tutti i viaggi conclusi negli ultimi 30 giorni, a prescindere dai filtri e dalla pagina.|推定値が揃っている走行の正味消費電力量の合計を総走行距離で割り、100を掛けます。TeslaMateの定格航続距離と消費係数を優先し、なければ行程詳細と同様に電力を積分します。電力データが欠ける区間は除外し、ゼロと負の値は含めます。上部の集計はフィルターやページに関わらず過去30日間の全完了走行が対象です。|추정 데이터가 완전한 주행의 순소비 전력량 합계를 총 주행거리로 나눈 뒤 100을 곱합니다. TeslaMate의 정격 주행거리와 소비 계수를 우선 사용하며 없으면 주행 상세와 같이 전력을 적분합니다. 전력 데이터가 누락된 구간은 제외하며 0과 음수는 포함합니다. 상단 요약은 필터와 페이지에 상관없이 최근 30일의 완료된 모든 주행을 집계합니다.
TMate 不接入广告 SDK、行为统计分析或跨应用追踪。使用内置演示、直连 Grafana 或直连自建服务时，车辆记录不会发送给 TMate Cloud。通过「云服务」登录后，所选云服务会处理账号认证及车辆数据查询。TMate Cloud 保存与账户关联的会话记录和最后使用时间，用于管理访问权限和登录状态。|TMate 不使用廣告 SDK、行為分析或跨 App 追蹤。使用內建示範或直連 Grafana／自架服務時，車輛紀錄不會傳至 TMate Cloud。透過雲端服務登入後，由所選服務處理帳號認證與車輛查詢。TMate Cloud 保存與帳號關聯的工作階段與最後使用時間，以管理存取及登入狀態。|TMate no usa SDK publicitarios, análisis de comportamiento ni seguimiento entre aplicaciones. Con la demo o la conexión directa a Grafana o a un servidor propio no se envían registros a TMate Cloud. Si inicias sesión en la nube, el servicio elegido autentica la cuenta y atiende las consultas del vehículo. TMate Cloud guarda las sesiones asociadas a la cuenta y su último uso para gestionar el acceso y el inicio de sesión.|O TMate não usa SDKs de anúncios, análise comportamental nem rastreamento entre apps. A demonstração e as conexões diretas ao Grafana ou a um servidor próprio não enviam registros ao TMate Cloud. Ao entrar pela nuvem, o serviço escolhido autentica a conta e processa consultas do veículo. O TMate Cloud guarda sessões vinculadas à conta e a data do último uso para gerenciar acesso e login.|TMate n’utilise aucun SDK publicitaire, aucune analyse comportementale ni aucun suivi entre applications. La démo et les connexions directes à Grafana ou à un serveur personnel n’envoient aucun relevé à TMate Cloud. En mode cloud, le service choisi authentifie le compte et traite les requêtes liées au véhicule. TMate Cloud conserve les sessions associées au compte et leur dernière utilisation pour gérer l’accès et la connexion.|TMate verwendet keine Werbe-SDKs, Verhaltensanalysen oder appübergreifendes Tracking. Bei der Demo oder einer Direktverbindung zu Grafana oder einem eigenen Dienst werden keine Fahrzeugdaten an TMate Cloud gesendet. Bei Cloud-Anmeldung authentifiziert der gewählte Dienst das Konto und verarbeitet Fahrzeugabfragen. TMate Cloud speichert kontobezogene Sitzungen und deren letzte Nutzung zur Verwaltung von Zugriff und Anmeldung.|TMate non usa SDK pubblicitari, analisi comportamentali o tracciamento tra app. La demo e i collegamenti diretti a Grafana o a un server proprio non inviano dati del veicolo a TMate Cloud. Con l’accesso cloud, il servizio scelto autentica l’account e gestisce le richieste dei dati. TMate Cloud conserva le sessioni associate all’account e l’ultimo utilizzo per gestire accessi e stato di login.|TMateは広告SDK、行動分析、アプリ間トラッキングを使用しません。デモ、Grafanaへの直接接続、自己ホストへの直接接続では車両記録をTMate Cloudへ送信しません。クラウド経由でログインすると、選択したサービスが認証と車両データの照会を処理します。TMate Cloudはアクセスとログイン状態の管理のため、アカウントに関連付けたセッションと最終利用時刻を保存します。|TMate는 광고 SDK, 행동 분석 또는 앱 간 추적을 사용하지 않습니다. 데모나 Grafana 또는 자체 서버에 직접 연결하면 차량 기록이 TMate Cloud로 전송되지 않습니다. 클라우드로 로그인하면 선택한 서비스가 인증과 차량 조회를 처리합니다. TMate Cloud는 접근 권한과 로그인 상태를 관리하기 위해 계정에 연결된 세션과 마지막 사용 시간을 저장합니다.
你填写的 Grafana 地址、自建服务地址、访问密钥、电费单价或可选高德 Web Key 仅保存在当前设备的本地存储中，用于直接向你指定的数据服务发起只读查询。本应用不支持任何远程控车操作，也不会读取车辆官方账号密码或访问令牌表。|Grafana 與自架服務網址、存取金鑰、電價及選填的高德 Web 金鑰僅儲存在本機，用於對指定服務發出唯讀查詢。TMate 不支援遠端控車，也不讀取原廠帳密或存取權杖表。|Las URLs de Grafana y del servicio propio, las claves, la tarifa eléctrica y la clave web opcional de Amap se guardan solo en el dispositivo para hacer consultas de solo lectura a los servicios indicados. TMate no controla vehículos a distancia ni lee credenciales de Tesla ni tablas de tokens.|Os endereços do Grafana e do serviço próprio, chaves de acesso, tarifa elétrica e chave web opcional do Amap são armazenados só no dispositivo para consultas de leitura aos serviços escolhidos. O TMate não controla veículos remotamente nem lê credenciais da Tesla ou tabelas de tokens.|Les URL Grafana et du serveur personnel, les clés d’accès, le tarif électrique et la clé Web Amap facultative restent sur cet appareil pour des requêtes en lecture seule aux services choisis. TMate ne commande pas le véhicule à distance et ne lit ni les identifiants Tesla ni les tables de jetons.|Grafana- und Server-URLs, Zugangsschlüssel, Stromtarif und optionaler Amap-Webschlüssel bleiben auf diesem Gerät und dienen Nur-Lese-Abfragen der gewählten Dienste. TMate steuert Fahrzeuge nicht fern und liest keine Tesla-Zugangsdaten oder Token-Tabellen.|Gli indirizzi di Grafana e del server proprio, le chiavi, la tariffa elettrica e l’eventuale chiave web Amap restano sul dispositivo per inviare richieste di sola lettura ai servizi scelti. TMate non controlla il veicolo da remoto e non legge le credenziali Tesla o le tabelle dei token.|Grafanaや自己ホストのURL、アクセスキー、電気料金、任意の高徳Webキーは端末内にのみ保存され、指定サービスへの読み取り専用照会に使われます。TMateは車両の遠隔操作やTesla認証情報、トークンテーブルの読み取りを行いません。|Grafana 및 자체 서버 주소, 접근 키, 전기 요금, 선택 사항인 Amap 웹 키는 이 기기에만 저장되며 지정 서비스에 읽기 전용 요청을 보내는 데 사용됩니다. TMate는 차량을 원격 제어하거나 Tesla 인증 정보나 토큰 테이블을 읽지 않습니다.
OpenStreetMap 或 CARTO 根据可视区域的瓦片索引返回底图。使用自配高德 Web Key 时，应用会向高德发送底图中心坐标和缩放信息。|OpenStreetMap 或 CARTO 依可視區域的圖磚索引提供底圖。使用自備高德 Web 金鑰時，App 會向高德傳送底圖中心座標及縮放資訊。|OpenStreetMap o CARTO sirven el mapa según los índices de teselas visibles. Con tu clave web de Amap, la aplicación envía a Amap las coordenadas del centro y el nivel de zoom.|O OpenStreetMap ou o CARTO retorna o mapa pelos índices dos blocos visíveis. Com sua chave web do Amap, o app envia ao Amap as coordenadas centrais e o nível de zoom.|OpenStreetMap ou CARTO fournit le fond selon les indices des tuiles visibles. Avec votre clé Web Amap, l’application envoie à Amap le centre et le niveau de zoom.|OpenStreetMap oder CARTO liefert Karten anhand der sichtbaren Kachelindizes. Mit eigenem Amap-Webschlüssel sendet die App Zentrum und Zoomstufe an Amap.|OpenStreetMap o CARTO forniscono il fondo in base agli indici delle tessere visibili. Con una chiave web Amap propria, l’app invia ad Amap le coordinate del centro e lo zoom.|OpenStreetMapまたはCARTOは表示範囲のタイルのインデックスに応じて地図を返します。独自の高徳Webキーを使う場合、アプリは地図の中心座標とズーム情報を高徳へ送信します。|OpenStreetMap 또는 CARTO는 보이는 영역의 타일 인덱스로 배경 지도를 제공합니다. 자체 Amap 웹 키를 사용하면 지도 중심 좌표와 확대 수준을 Amap으로 보냅니다.
连接 TMate Cloud 后，应用会将车辆和行程标识、地图焦点及缩放参数发送给 TMate Cloud。若托管地图可用，云服务会根据行程计算底图范围，再向高德请求静态地图。如托管地图不可用，可切换到开源底图。地图请求适用相应服务的隐私政策。|連線 TMate Cloud 後，App 會傳送車輛與行程代碼、地圖焦點和縮放參數。託管地圖可用時，雲端服務依行程計算範圍，再向高德請求靜態地圖。若不可用，可切換至開放底圖。請求適用相應服務的隱私權政策。|Al conectarse a TMate Cloud, la app envía identificadores de vehículo y viaje, foco y zoom. Si hay mapas alojados, el servicio calcula el área a partir del viaje y solicita un mapa estático a Amap. Si no están disponibles, puedes usar el mapa abierto. Se aplica la política de privacidad del proveedor correspondiente.|Ao conectar ao TMate Cloud, o app envia identificadores de veículo e viagem, foco e zoom. Quando o mapa hospedado está disponível, o serviço calcula a área da viagem e pede um mapa estático ao Amap. Se indisponível, você pode usar o mapa aberto. Vale a política de privacidade do provedor correspondente.|Une fois connecté à TMate Cloud, l’app envoie les identifiants du véhicule et du trajet ainsi que le centre et le zoom. Si la carte hébergée est disponible, le service calcule la zone à partir du trajet et demande une carte statique à Amap. Sinon, utilisez le fond ouvert. La politique du fournisseur concerné s’applique.|Bei Verbindung zu TMate Cloud sendet die App Fahrzeug- und Fahrtkennung, Kartenfokus und Zoom. Bei verfügbarer gehosteter Karte berechnet der Dienst den Bereich aus der Fahrt und fordert bei Amap eine statische Karte an. Andernfalls kannst du zur offenen Karte wechseln. Es gilt die Datenschutzerklärung des jeweiligen Dienstes.|Quando è connessa a TMate Cloud, l’app invia gli identificativi di veicolo e viaggio, il centro della mappa e lo zoom. Se la mappa ospitata è disponibile, il servizio calcola l’area dal viaggio e richiede ad Amap una mappa statica. Altrimenti si può usare la mappa aperta. Si applica l’informativa del fornitore interessato.|TMate Cloudに接続すると、車両ID、走行ID、地図の中心とズーム情報をTMate Cloudに送信します。ホスト地図が利用可能なら、走行から表示範囲を計算し、高徳に静的地図を要求します。利用できない場合はオープン地図に切り替えられます。地図リクエストには各サービスのポリシーが適用されます。|TMate Cloud에 연결하면 차량 및 주행 ID, 지도 중심과 확대 정보가 전송됩니다. 호스팅 지도를 사용할 수 있으면 서비스가 주행에서 범위를 계산하고 Amap에 정적 지도를 요청합니다. 사용할 수 없으면 공개 지도로 전환할 수 있습니다. 요청에는 해당 서비스의 개인정보 처리방침이 적용됩니다.
你可以在「设置 → 数据源」断开连接或退出登录，以清除本机保存的会话凭证。卸载应用会删除本机保存的偏好。若要注销云端账号或删除云端数据，请联系所连接的云服务提供方。|在「設定 → 資料來源」中斷連線或登出即可清除本機工作階段憑證。解除安裝會刪除本機偏好。若要註銷雲端帳號或刪除雲端資料，請聯絡已連線的雲端服務供應商。|Desconecta el servicio o cierra sesión en Ajustes → Fuente para borrar las credenciales de sesión locales. Desinstalar la app borra las preferencias del dispositivo. Para cerrar la cuenta en la nube o borrar sus datos, contacta al proveedor conectado.|Desconecte o serviço ou saia em Configurações → Fonte para limpar as credenciais de sessão locais. Desinstalar o app apaga as preferências do dispositivo. Para encerrar a conta na nuvem ou excluir dados, contate o provedor conectado.|Déconnectez le service ou quittez la session dans Réglages → Source pour supprimer les identifiants locaux. La désinstallation efface les préférences locales. Pour fermer le compte cloud ou supprimer ses données, contactez le fournisseur connecté.|Trenne den Dienst oder melde dich unter Einstellungen → Quelle ab, um lokale Sitzungsdaten zu löschen. Die Deinstallation entfernt lokale Einstellungen. Zum Löschen des Cloud-Kontos oder der Cloud-Daten wende dich an den verbundenen Anbieter.|Disconnetti il servizio o esci in Impostazioni → Origine per eliminare le credenziali locali della sessione. La disinstallazione elimina le preferenze locali. Per chiudere l’account cloud o eliminare i dati, contatta il fornitore collegato.|「設定 → データソース」で切断またはログアウトすると端末のセッション認証情報を削除できます。アンインストールで端末内の設定を削除します。クラウドアカウントやデータの削除は接続先のサービス提供者にお問い合わせください。|설정 → 데이터 소스에서 연결을 끊거나 로그아웃하면 기기에 저장된 세션 정보를 지울 수 있습니다. 앱을 제거하면 로컬 설정이 삭제됩니다. 클라우드 계정이나 데이터를 삭제하려면 연결한 제공업체에 문의하세요.
TMate 是基于开源项目 TeslaMate 开发的独立第三方只读数据工具，与 Tesla, Inc. 无任何官方关联、授权或背书。|TMate 是基於開放原始碼專案 TeslaMate 的獨立第三方唯讀工具，與 Tesla, Inc. 沒有官方關聯、授權或背書。|TMate es una herramienta independiente de solo lectura basada en el proyecto abierto TeslaMate. Tesla, Inc. no está afiliada a ella, ni la autoriza ni la respalda.|O TMate é uma ferramenta independente, somente de leitura, baseada no projeto aberto TeslaMate. Não é afiliado, autorizado nem endossado pela Tesla, Inc.|TMate est un outil indépendant en lecture seule basé sur le projet libre TeslaMate. Il n’est ni affilié à Tesla, Inc., ni autorisé ou soutenu par celle-ci.|TMate ist ein unabhängiges Nur-Lese-Werkzeug auf Basis des Open-Source-Projekts TeslaMate. Es ist weder mit Tesla, Inc. verbunden, noch von ihr autorisiert oder unterstützt.|TMate è uno strumento indipendente di sola lettura basato sul progetto open source TeslaMate. Non è affiliato, autorizzato o approvato da Tesla, Inc.|TMateはオープンソースのTeslaMateを基にした独立した読み取り専用ツールで、Tesla, Inc.との公式な提携、許諾、推奨はありません。|TMate는 오픈 소스 TeslaMate를 기반으로 하는 독립적인 읽기 전용 도구로, Tesla, Inc.와 공식 관계가 없으며 승인이나 보증을 받지 않았습니다.
本应用不提供远程控车，也不采集车辆官方账号密码或访问令牌。|本 App 不提供遠端控車，也不蒐集原廠帳號密碼或存取權杖。|La aplicación no controla vehículos a distancia ni recopila credenciales o tokens de Tesla.|O app não controla veículos remotamente nem coleta credenciais ou tokens da Tesla.|L’app ne commande pas le véhicule à distance et ne collecte ni identifiants ni jetons Tesla.|Die App steuert Fahrzeuge nicht fern und erhebt keine Tesla-Zugangsdaten oder Token.|L’app non controlla il veicolo da remoto e non raccoglie credenziali o token Tesla.|車両の遠隔操作やTeslaの認証情報・アクセストークンの収集は行いません。|차량을 원격 제어하거나 Tesla 인증 정보 및 토큰을 수집하지 않습니다.
最后记录|最後紀錄|Última lectura|Última leitura|Dernier relevé|Letzte Messung|Ultima lettura|最終記録|마지막 측정값
已保存高德 Web Key 并切换为高德地图（仅保存于当前设备）|已在本機儲存高德 Web 金鑰並切換至高德地圖|Clave web de Amap guardada en este dispositivo. Amap está activo.|Chave web do Amap salva neste dispositivo. Amap está ativo.|Clé Web Amap enregistrée sur cet appareil. Amap est actif.|Amap-Webschlüssel auf diesem Gerät gespeichert. Amap ist aktiv.|Chiave web Amap salvata su questo dispositivo. Amap è attivo.|高徳Webキーをこの端末に保存し、高徳地図に切り替えました。|이 기기에 Amap 웹 키를 저장하고 Amap으로 전환했습니다.
请输入 0–1000 之间的单价，最多 4 位小数；留空关闭估算|請輸入 0–1000 的單價，最多 4 位小數；留空關閉估算。|Ingresa una tarifa de 0 a 1000 con hasta cuatro decimales. Déjala en blanco para desactivar la estimación.|Informe um valor entre 0 e 1000, com até quatro casas decimais. Deixe em branco para desativar a estimativa.|Saisissez un tarif de 0 à 1 000 avec quatre décimales au plus. Laissez vide pour désactiver l’estimation.|Gib einen Preis von 0 bis 1000 mit bis zu vier Nachkommastellen ein. Leer lassen, um die Schätzung zu deaktivieren.|Inserisci una tariffa tra 0 e 1000 con al massimo quattro decimali. Lascia vuoto per disattivare la stima.|0～1000の単価を小数点以下4桁以内で入力してください。空欄にすると推定を無効にします。|0~1000 사이의 단가를 소수점 넷째 자리까지 입력하세요. 비워 두면 추정을 끕니다.
趟 ·|趟 ·|viaj. ·|viag. ·|traj. ·|Fahrt(en) ·|viag. ·|回 ·|회 ·
 · 估| · 估| · est.| · est.| · est.| · gesch.| · stima| · 推定| · 추정
/度|/kWh|/kWh|/kWh|/kWh|/kWh|/kWh|/kWh|/kWh
行程底图来源|行程底圖來源|Origen del mapa base|Fonte do mapa base|Source du fond de carte|Grundkartenquelle|Fonte della mappa di base|背景地図の提供元|배경 지도 출처
开源底图（免 Key）|開放底圖（免金鑰）|Mapa abierto (sin clave)|Mapa aberto (sem chave)|Fond ouvert (sans clé)|Offene Karte (ohne Schlüssel)|Mappa aperta (senza chiave)|オープン地図（キー不要）|공개 지도 (키 불필요)
高德地图（中文）|高德地圖（中文）|Amap (chino)|Amap (chinês)|Amap (chinois)|Amap (Chinesisch)|Amap (cinese)|高徳地図（中国語）|Amap (중국어)
开源底图风格|開放底圖樣式|Estilo del mapa base|Estilo do mapa base|Style du fond de carte|Grundkartenstil|Stile della mappa di base|背景地図のスタイル|배경 지도 스타일
OSM 标准|OSM 標準|OSM estándar|OSM padrão|OSM standard|OSM Standard|OSM standard|OSM 標準|OSM 기본
CARTO 浅色|CARTO 淺色|CARTO claro|CARTO claro|CARTO clair|CARTO Hell|CARTO chiaro|CARTO ライト|CARTO 밝게
CARTO 浅色（高清）|CARTO 淺色（高畫質）|CARTO claro (alta resolución)|CARTO claro (alta resolução)|CARTO clair (haute définition)|CARTO Hell (hohe Auflösung)|CARTO chiaro (alta risoluzione)|CARTO ライト（高解像度）|CARTO 밝게 (고해상도)
保存 Key|儲存金鑰|Guardar clave|Salvar chave|Enregistrer la clé|Schlüssel speichern|Salva chiave|キーを保存|키 저장
清除|清除|Borrar|Limpar|Effacer|Löschen|Cancella|消去|지우기
电费单价（|電費單價（|Tarifa eléctrica (|Tarifa de energia (|Tarif de l’électricité (|Strompreis (|Tariffa elettrica (|電気料金単価（|전기 요금 단가 (
语言保存失败|無法儲存語言|No se pudo guardar el idioma|Não foi possível salvar o idioma|Impossible d’enregistrer la langue|Sprache konnte nicht gespeichert werden|Impossibile salvare la lingua|言語を保存できませんでした|언어를 저장할 수 없습니다
km · kWh · °C · 北京时间|km · kWh · °C · 北京時間|km · kWh · °C · Hora de Pekín|km · kWh · °C · Horário de Pequim|km · kWh · °C · Heure de Pékin|km · kWh · °C · Peking-Zeit|km · kWh · °C · Ora di Pechino|km · kWh · °C · 北京時間|km · kWh · °C · 베이징 시간`;

function buildTranslations(
  languages: readonly string[],
  sourceRows: string,
): Record<string, Record<string, string>> {
  const messages = sourceRows.split('\n').map((row) => row.split('|'));
  return Object.fromEntries(
    languages.map((language, index) => [
      language,
      Object.fromEntries(
        messages.map(([source, ...values]) => [source, values[index]]),
      ),
    ]),
  );
}

export const regionalTranslations = {
  ...buildTranslations(regionalLanguages, rows),
  ...buildTranslations(additionalLanguages, additionalRows),
};
