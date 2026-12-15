type ErrorId =
  | 'grafanaHttp'
  | 'grafanaQuery'
  | 'saasLoginCredentials'
  | 'saasLoginHttp'
  | 'savedReconnect'
  | 'updateCheckHttp'
  | 'updateCheckInvalidResponse'
  | 'apkHttp'
  | 'apkAddress'
  | 'apkCache'
  | 'apkChecksum'
  | 'apkInstall';

type MessageId = ErrorId | 'requiredUpdate';

const languages = [
  'zh-CN',
  'en-US',
  'zh-TW',
  'es-419',
  'pt-BR',
  'fr-FR',
  'de-DE',
  'it-IT',
  'ja-JP',
  'ko-KR',
  'id-ID',
  'vi-VN',
  'th-TH',
  'tr-TR',
  'pl-PL',
  'nl-NL',
] as const;

type ErrorMessages = readonly string[] & {
  length: (typeof languages)['length'];
};
const messages = {
  grafanaHttp: [
    'Grafana 返回错误（HTTP {0}），请检查服务状态',
    'Grafana returned an error (HTTP {0}). Check the service status.',
    'Grafana 回傳錯誤（HTTP {0}），請檢查服務狀態',
    'Grafana devolvió un error (HTTP {0}). Revisa el estado del servicio.',
    'O Grafana retornou um erro (HTTP {0}). Verifique o status do serviço.',
    'Grafana a renvoyé une erreur (HTTP {0}). Vérifiez l’état du service.',
    'Grafana hat einen Fehler zurückgegeben (HTTP {0}). Prüfe den Dienststatus.',
    'Grafana ha restituito un errore (HTTP {0}). Controlla lo stato del servizio.',
    'Grafana がエラーを返しました（HTTP {0}）。サービスの状態を確認してください。',
    'Grafana가 오류를 반환했습니다(HTTP {0}). 서비스 상태를 확인하세요.',
    'Grafana mengembalikan kesalahan (HTTP {0}). Periksa status layanan.',
    'Grafana trả về lỗi (HTTP {0}). Hãy kiểm tra trạng thái dịch vụ.',
    'Grafana ส่งคืนข้อผิดพลาด (HTTP {0}) โปรดตรวจสอบสถานะบริการ',
    'Grafana hata döndürdü (HTTP {0}). Hizmet durumunu kontrol edin.',
    'Grafana zwróciła błąd (HTTP {0}). Sprawdź stan usługi.',
    'Grafana gaf een fout terug (HTTP {0}). Controleer de servicestatus.',
  ],
  grafanaQuery: [
    'Grafana 查询失败：{0}',
    'Grafana query failed: {0}',
    'Grafana 查詢失敗：{0}',
    'Error en la consulta a Grafana: {0}',
    'Falha na consulta ao Grafana: {0}',
    'La requête Grafana a échoué : {0}',
    'Grafana-Abfrage fehlgeschlagen: {0}',
    'Query Grafana non riuscita: {0}',
    'Grafana のクエリに失敗しました：{0}',
    'Grafana 쿼리에 실패했습니다: {0}',
    'Kueri Grafana gagal: {0}',
    'Truy vấn Grafana thất bại: {0}',
    'ค้นหาข้อมูลจาก Grafana ไม่สำเร็จ: {0}',
    'Grafana sorgusu başarısız oldu: {0}',
    'Zapytanie Grafana nie powiodło się: {0}',
    'Grafana-query mislukt: {0}',
  ],
  saasLoginCredentials: [
    '云服务账号或密码错误{0}',
    'Incorrect cloud account or password.',
    '雲端服務的帳號或密碼錯誤。',
    'La cuenta o la contraseña del servicio en la nube no son correctas.',
    'A conta ou a senha do serviço de nuvem está incorreta.',
    'Le compte ou le mot de passe du service cloud est incorrect.',
    'Das Cloud-Konto oder das Passwort ist falsch.',
    'L’account o la password del servizio cloud non è corretto.',
    'クラウドサービスのアカウントまたはパスワードが正しくありません。',
    '클라우드 서비스 계정 또는 비밀번호가 올바르지 않습니다.',
    'Akun atau kata sandi cloud salah.',
    'Sai tài khoản hoặc mật khẩu đám mây.',
    'บัญชีหรือรหัสผ่านคลาวด์ไม่ถูกต้อง',
    'Bulut hesabı veya parolası yanlış.',
    'Nieprawidłowe konto lub hasło do chmury.',
    'Onjuist cloudaccount of wachtwoord.',
  ],
  saasLoginHttp: [
    '云服务登录失败（HTTP {0}），请稍后重试',
    'Cloud sign-in failed (HTTP {0}). Try again shortly.',
    '雲端服務登入失敗（HTTP {0}），請稍後再試',
    'No se pudo iniciar sesión en la nube (HTTP {0}). Inténtalo de nuevo en unos momentos.',
    'Não foi possível entrar no serviço de nuvem (HTTP {0}). Tente novamente em instantes.',
    'Impossible de se connecter au service cloud (HTTP {0}). Réessayez dans un instant.',
    'Die Anmeldung beim Cloud-Dienst ist fehlgeschlagen (HTTP {0}). Versuchen Sie es gleich erneut.',
    'Accesso al servizio cloud non riuscito (HTTP {0}). Riprova tra poco.',
    'クラウドサービスにログインできませんでした（HTTP {0}）。しばらくしてからお試しください。',
    '클라우드 서비스에 로그인하지 못했습니다(HTTP {0}). 잠시 후 다시 시도하세요.',
    'Gagal masuk ke layanan cloud (HTTP {0}). Coba lagi nanti.',
    'Không thể đăng nhập dịch vụ đám mây (HTTP {0}). Hãy thử lại sau.',
    'เข้าสู่ระบบคลาวด์ไม่สำเร็จ (HTTP {0}) โปรดลองอีกครั้งภายหลัง',
    'Bulut oturumu açılamadı (HTTP {0}). Daha sonra tekrar deneyin.',
    'Nie udało się zalogować do usługi w chmurze (HTTP {0}). Spróbuj ponownie za chwilę.',
    'Aanmelden bij de cloudservice mislukt (HTTP {0}). Probeer het straks opnieuw.',
  ],
  savedReconnect: [
    '自动重连已保存的连接失败：{0}',
    'Could not reconnect to the saved service: {0}',
    '無法自動重新連線至已儲存的服務：{0}',
    'No se pudo restablecer la conexión guardada: {0}',
    'Não foi possível restabelecer a conexão salva: {0}',
    'Impossible de rétablir la connexion enregistrée : {0}',
    'Die gespeicherte Verbindung konnte nicht wiederhergestellt werden: {0}',
    'Impossibile ristabilire la connessione salvata: {0}',
    '保存した接続を復元できませんでした：{0}',
    '저장된 연결을 복원할 수 없습니다: {0}',
    'Tidak dapat menyambungkan kembali koneksi yang tersimpan: {0}',
    'Không thể kết nối lại với dịch vụ đã lưu: {0}',
    'เชื่อมต่อกับบริการที่บันทึกไว้อีกครั้งไม่ได้: {0}',
    'Kayıtlı bağlantı yeniden kurulamadı: {0}',
    'Nie udało się ponownie nawiązać zapisanego połączenia: {0}',
    'De opgeslagen verbinding kon niet worden hersteld: {0}',
  ],
  updateCheckHttp: [
    '版本检测服务返回 HTTP {0}',
    'The update service returned HTTP {0}.',
    '更新檢查服務回傳 HTTP {0}',
    'El servicio de actualizaciones devolvió HTTP {0}.',
    'O serviço de atualização retornou HTTP {0}.',
    'Le service de mise à jour a renvoyé HTTP {0}.',
    'Der Aktualisierungsdienst hat HTTP {0} zurückgegeben.',
    'Il servizio di aggiornamento ha restituito HTTP {0}.',
    'アップデートサービスが HTTP {0} を返しました。',
    '업데이트 서비스가 HTTP {0}을 반환했습니다.',
    'Layanan pembaruan mengembalikan HTTP {0}.',
    'Dịch vụ cập nhật trả về HTTP {0}.',
    'บริการอัปเดตส่งคืน HTTP {0}',
    'Güncelleme hizmeti HTTP {0} döndürdü.',
    'Usługa aktualizacji zwróciła HTTP {0}.',
    'De updateservice gaf HTTP {0} terug.',
  ],
  updateCheckInvalidResponse: [
    '更新服务返回了无效的响应，请检查更新服务地址后重试',
    'The update service returned an invalid response. Check the service URL and try again.',
    '更新服務回傳無效的回應，請檢查更新服務網址後再試',
    'El servicio de actualizaciones devolvió una respuesta no válida. Revisa la URL e inténtalo de nuevo.',
    'O serviço de atualização retornou uma resposta inválida. Verifique a URL e tente novamente.',
    'Le service de mise à jour a renvoyé une réponse invalide. Vérifiez son URL et réessayez.',
    'Der Aktualisierungsdienst hat eine ungültige Antwort gesendet. Prüfe die Dienst-URL und versuche es erneut.',
    'Il servizio di aggiornamento ha restituito una risposta non valida. Controlla l’URL e riprova.',
    'アップデートサービスから無効な応答が返されました。サービスの URL を確認してから、再試行してください。',
    '업데이트 서비스가 잘못된 응답을 반환했습니다. 서비스 URL을 확인하고 다시 시도하세요.',
    'Layanan pembaruan mengembalikan respons yang tidak valid. Periksa URL layanan dan coba lagi.',
    'Dịch vụ cập nhật trả về phản hồi không hợp lệ. Hãy kiểm tra URL và thử lại.',
    'บริการอัปเดตส่งการตอบกลับที่ไม่ถูกต้อง โปรดตรวจสอบ URL ของบริการแล้วลองอีกครั้ง',
    'Güncelleme hizmeti geçersiz bir yanıt verdi. Hizmet adresini kontrol edip tekrar deneyin.',
    'Usługa aktualizacji zwróciła nieprawidłową odpowiedź. Sprawdź adres URL usługi i spróbuj ponownie.',
    'De updateservice gaf een ongeldig antwoord. Controleer de service-URL en probeer het opnieuw.',
  ],
  requiredUpdate: [
    '此版本需要更新，请更新后继续使用。',
    'An update is required to continue using TMate.',
    '此版本需要更新，請更新後繼續使用。',
    'Se requiere una actualización para seguir usando TMate.',
    'É necessário atualizar para continuar usando o TMate.',
    'Une mise à jour est nécessaire pour continuer à utiliser TMate.',
    'Um TMate weiter zu nutzen, musst du die App aktualisieren.',
    'È necessario aggiornare l’app per continuare a usare TMate.',
    'TMate を引き続き使用するにはアップデートが必要です。',
    'TMate를 계속 사용하려면 업데이트해야 합니다.',
    'Pembaruan diperlukan untuk terus menggunakan TMate.',
    'Bạn cần cập nhật để tiếp tục sử dụng TMate.',
    'ต้องอัปเดตเพื่อใช้งาน TMate ต่อ',
    'TMate’i kullanmaya devam etmek için güncelleme gerekiyor.',
    'Aby dalej korzystać z TMate, zaktualizuj aplikację.',
    'Werk TMate bij om de app te blijven gebruiken.',
  ],
  apkHttp: [
    '安装包下载失败（HTTP {0}）',
    'Could not download the update (HTTP {0}).',
    '安裝套件下載失敗（HTTP {0}）',
    'No se pudo descargar la actualización (HTTP {0}).',
    'Não foi possível baixar a atualização (HTTP {0}).',
    'Impossible de télécharger la mise à jour (HTTP {0}).',
    'Das Update konnte nicht heruntergeladen werden (HTTP {0}).',
    'Impossibile scaricare l’aggiornamento (HTTP {0}).',
    'アップデートをダウンロードできませんでした（HTTP {0}）。',
    '업데이트를 다운로드할 수 없습니다(HTTP {0}).',
    'Pembaruan tidak dapat diunduh (HTTP {0}).',
    'Không thể tải bản cập nhật (HTTP {0}).',
    'ดาวน์โหลดอัปเดตไม่ได้ (HTTP {0})',
    'Güncelleme indirilemedi (HTTP {0}).',
    'Nie udało się pobrać aktualizacji (HTTP {0}).',
    'De update kon niet worden gedownload (HTTP {0}).',
  ],
  apkAddress: [
    '更新包下载地址无效',
    'The update download URL is invalid.',
    '更新套件下載網址無效',
    'La URL de descarga de la actualización no es válida.',
    'O URL de download da atualização é inválido.',
    'L’URL de téléchargement de la mise à jour est invalide.',
    'Die Download-URL für das Update ist ungültig.',
    'L’URL di download dell’aggiornamento non è valido.',
    'アップデートのダウンロード URL が無効です。',
    '업데이트 다운로드 URL이 올바르지 않습니다.',
    'URL unduhan pembaruan tidak valid.',
    'URL tải bản cập nhật không hợp lệ.',
    'URL ดาวน์โหลดอัปเดตไม่ถูกต้อง',
    'Güncelleme indirme adresi geçersiz.',
    'Adres URL pobierania aktualizacji jest nieprawidłowy.',
    'De download-URL van de update is ongeldig.',
  ],
  apkCache: [
    '无法创建更新缓存目录',
    'Could not create storage for the update.',
    '無法建立更新快取資料夾',
    'No se pudo crear el espacio para la actualización.',
    'Não foi possível criar a pasta temporária da atualização.',
    'Impossible de créer le dossier temporaire de la mise à jour.',
    'Der temporäre Ordner für das Update konnte nicht erstellt werden.',
    'Impossibile creare la cartella temporanea per l’aggiornamento.',
    'アップデート用の一時フォルダを作成できませんでした。',
    '업데이트용 임시 폴더를 만들 수 없습니다.',
    'Folder sementara untuk pembaruan tidak dapat dibuat.',
    'Không thể tạo thư mục tạm cho bản cập nhật.',
    'สร้างโฟลเดอร์ชั่วคราวสำหรับอัปเดตไม่ได้',
    'Güncelleme için geçici klasör oluşturulamadı.',
    'Nie udało się utworzyć folderu tymczasowego aktualizacji.',
    'De tijdelijke map voor de update kon niet worden aangemaakt.',
  ],
  apkChecksum: [
    '安装包 SHA-256 校验失败，已中止安装',
    'The SHA-256 check failed. Installation stopped.',
    '安裝套件 SHA-256 驗證失敗，已停止安裝',
    'Falló la verificación SHA-256. Se detuvo la instalación.',
    'A verificação SHA-256 falhou. A instalação foi interrompida.',
    'La vérification SHA-256 a échoué. L’installation a été interrompue.',
    'Die SHA-256-Prüfung ist fehlgeschlagen. Die Installation wurde abgebrochen.',
    'La verifica SHA-256 non è riuscita. L’installazione è stata interrotta.',
    'SHA-256 の検証に失敗したため、インストールを中止しました。',
    'SHA-256 검증에 실패하여 설치를 중단했습니다.',
    'Pemeriksaan SHA-256 gagal. Pemasangan dihentikan.',
    'Xác minh SHA-256 thất bại. Đã dừng cài đặt.',
    'การตรวจสอบ SHA-256 ล้มเหลว จึงหยุดการติดตั้ง',
    'SHA-256 doğrulaması başarısız oldu. Kurulum durduruldu.',
    'Sprawdzenie SHA-256 nie powiodło się. Instalacja została przerwana.',
    'De SHA-256-controle is mislukt. De installatie is gestopt.',
  ],
  apkInstall: [
    '下载或安装更新失败，请稍后重试',
    'Could not download or install the update. Try again.',
    '下載或安裝更新失敗，請稍後再試',
    'No se pudo descargar o instalar la actualización. Inténtalo de nuevo.',
    'Não foi possível baixar ou instalar a atualização. Tente novamente.',
    'Impossible de télécharger ou d’installer la mise à jour. Réessayez.',
    'Das Update konnte nicht heruntergeladen oder installiert werden. Versuche es erneut.',
    'Impossibile scaricare o installare l’aggiornamento. Riprova.',
    'アップデートのダウンロードまたはインストールに失敗しました。再試行してください。',
    '업데이트를 다운로드하거나 설치할 수 없습니다. 다시 시도하세요.',
    'Pembaruan tidak dapat diunduh atau dipasang. Coba lagi.',
    'Không thể tải hoặc cài đặt bản cập nhật. Hãy thử lại.',
    'ดาวน์โหลดหรือติดตั้งอัปเดตไม่ได้ โปรดลองอีกครั้ง',
    'Güncelleme indirilemedi veya yüklenemedi. Tekrar deneyin.',
    'Nie udało się pobrać ani zainstalować aktualizacji. Spróbuj ponownie.',
    'De update kon niet worden gedownload of geïnstalleerd. Probeer opnieuw.',
  ],
} as const satisfies Record<MessageId, ErrorMessages>;

export function localizedMessage(
  id: MessageId,
  language: string,
  argument: number | string = '',
): string {
  const index = languages.findIndex((locale) => locale === language);
  return (messages[id][index] ?? messages[id][1]).replace('{0}', () =>
    String(argument),
  );
}

export class LocalizedError extends Error {
  readonly id: ErrorId;
  readonly argument: number | string | Error;

  constructor(
    id: ErrorId,
    argument: number | string | Error = '',
    fallbackMessage?: string,
  ) {
    super(
      fallbackMessage ??
        localizedMessage(
          id,
          'zh-CN',
          argument instanceof Error ? argument.message : argument,
        ),
    );
    this.id = id;
    this.argument = argument;
  }
}

export type DisplayError = string | LocalizedError;

export function displayError(error: unknown, fallback: string): DisplayError {
  if (error instanceof LocalizedError) return error;
  return error instanceof Error ? error.message : fallback;
}

export function translateDisplayError(
  error: string | Error,
  language: string,
  translate: (message: string) => string,
): string {
  if (error instanceof LocalizedError) {
    const argument =
      error.argument instanceof Error
        ? translateDisplayError(error.argument, language, translate)
        : error.argument;
    return localizedMessage(error.id, language, argument);
  }
  return translate(error instanceof Error ? error.message : error);
}

export function nativeUpdateError(error: unknown): LocalizedError {
  const details = error as {
    code?: string;
    data?: { status?: unknown };
  } | null;
  switch (details?.code) {
    case 'TMATE_APK_HTTP': {
      const status = details.data?.status;
      if (
        typeof status === 'number' &&
        Number.isInteger(status) &&
        status >= 100 &&
        status <= 599
      ) {
        return new LocalizedError('apkHttp', status);
      }
      break;
    }
    case 'TMATE_APK_ADDRESS':
      return new LocalizedError('apkAddress');
    case 'TMATE_APK_CACHE':
      return new LocalizedError('apkCache');
    case 'TMATE_APK_CHECKSUM':
      return new LocalizedError('apkChecksum');
  }
  return new LocalizedError('apkInstall');
}
