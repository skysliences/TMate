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
数据源|資料來源|Fuente|Fonte|Source|Datenquelle|Origine|データソース|데이터 소스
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
平均能耗|平均能耗|Consumo medio|Consumo médio|Consommation moyenne|Durchschnittsverbrauch|Consumo medio|平均電費|평균 전력 소비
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
自建|自架|Autohospedado|Auto-hospedado|Auto-hébergé|Selbst gehostet|Self-hosted|セルフホスト|자체 호스팅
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
