import{n as __exportAll,r as __toESM,t as __commonJSMin}from"./rolldown-runtime-XKyaHtl9.js";var api_default=`<?php\r
// Punto de entrada único de la API (todo /api/* llega aquí por reescritura de URL).\r
\r
require_once __DIR__ . '/src/Config.php';\r
require_once __DIR__ . '/src/bootstrap.php';\r
\r
// Nada de HTML de error de PHP en las respuestas: todo es JSON.\r
ini_set('display_errors', '0');\r
error_reporting(E_ALL);\r
\r
try {\r
    $metodo = Http::metodo();\r
    $origen = Http::cabecera('Origin');\r
    $permitidos = Config::lista('CORS_ORIGINS');\r
    if ($origen !== null && in_array($origen, $permitidos, true)) {\r
        header('Access-Control-Allow-Origin: ' . $origen);\r
        header('Vary: Origin');\r
        header('Access-Control-Allow-Headers: Authorization, Content-Type');\r
        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');\r
        header('Access-Control-Expose-Headers: Content-Disposition');\r
    }\r
    if ($metodo === 'OPTIONS') Http::sinContenido(204);\r
\r
    $router = require __DIR__ . '/src/rutas.php';\r
    $router->despachar($metodo, Http::ruta());\r
} catch (NegocioException $e) {\r
    Http::error($e->status, $e->codigo, $e->getMessage(), $e->campos);\r
} catch (PDOException $e) {\r
    $sqlstate = (string) $e->getCode();\r
    $mysql = isset($e->errorInfo[1]) ? (int) $e->errorInfo[1] : 0;\r
    if ($sqlstate === '23000') {\r
        error_log('Violación de integridad: ' . $e->getMessage());\r
        Http::error(409, 'INTEGRIDAD', 'La operación viola una restricción de datos (duplicado o referencia inválida)');\r
    }\r
    if ($mysql === 1213 || $mysql === 1205) { // deadlock / espera de bloqueo agotada: dos cambios simultáneos al mismo dato\r
        Http::error(409, 'CONFLICTO_VERSION', 'Alguien más modificó este registro. Recarga e inténtalo de nuevo.');\r
    }\r
    error_log('Error de base de datos: ' . $e->getMessage());\r
    Http::error(500, 'ERROR_INTERNO', 'Error interno del servidor');\r
} catch (Throwable $e) {\r
    error_log('Error no controlado: ' . $e->getMessage() . ' en ' . $e->getFile() . ':' . $e->getLine());\r
    Http::error(500, 'ERROR_INTERNO', 'Error interno del servidor');\r
}\r
`,Adjuntos_default=`<?php\r
\r
/** Adjuntos de un RQ e imágenes (editor, portadas, fondos). El binario vive en el almacenamiento; aquí solo metadatos. */\r
class Adjuntos\r
{\r
    private static $EXTENSIONES_ADJUNTO = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'ppt', 'pptx', 'txt', 'md', 'zip', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'sql', 'json', 'xml'];\r
    private static $EXTENSIONES_IMAGEN = ['png', 'jpg', 'jpeg', 'gif', 'webp'];\r
\r
    public static function maxBytes()\r
    {\r
        return (int) Config::get('STORAGE_MAX_BYTES', 8 * 1024 * 1024);\r
    }\r
\r
    private static function dto(array $a)\r
    {\r
        return ['id' => (int) $a['id'], 'nombre' => $a['nombre_archivo'], 'tipoMime' => $a['tipo_mime'], 'tamanoBytes' => (int) $a['tamano_bytes'],\r
            'creadoEn' => Util::iso($a['creado_en']), 'subidoPor' => (int) $a['subido_por']];\r
    }\r
\r
    // --------------------------------------------------------------- endpoints\r
\r
    public static function listar($p, $u)\r
    {\r
        $rqId = (int) $p['rqId'];\r
        Rqs::cargar($rqId);\r
        Http::json(array_map([self::class, 'dto'], Db::todas(\r
            "SELECT * FROM adjuntos_rq WHERE rq_id = ? AND tipo = 'ADJUNTO' AND eliminado_en IS NULL ORDER BY creado_en DESC, id DESC", [$rqId]\r
        )));\r
    }\r
\r
    /** Adjuntar documentos: quien puede editar el RQ (coordinador/admin, desarrollador asignado, o el analista que lo subió mientras esté Pendiente). */\r
    public static function subir($p, $u)\r
    {\r
        $rqId = (int) $p['rqId'];\r
        $adjunto = Db::transaccion(function () use ($rqId, $u) {\r
            $rq = Rqs::cargar($rqId);\r
            if (!Permisos::puedeAdjuntar($u)) {\r
                throw NegocioException::prohibido('Los analistas y el comercial documentan el requerimiento en la plataforma (Especificación y Notas del RQ), no con archivos adjuntos');\r
            }\r
            Permisos::exigirEditar($rq, $u);\r
            $a = self::guardar($rq, $u, 'ADJUNTO', self::$EXTENSIONES_ADJUNTO);\r
            Notificador::cambio($rq, 'ADJUNTO', $u['nombre'] . ' adjuntó ' . $a['nombre_archivo'] . ' en ' . $rq['codigo'], $u, true);\r
            return $a;\r
        });\r
        Http::json(self::dto($adjunto), 201);\r
    }\r
\r
    /** Imágenes pegadas/insertadas en el editor enriquecido. */\r
    public static function subirImagen($p, $u)\r
    {\r
        $rqId = (int) $p['rqId'];\r
        $a = Db::transaccion(function () use ($rqId, $u) {\r
            $rq = Rqs::cargar($rqId);\r
            Permisos::exigirEditar($rq, $u);\r
            return self::guardar($rq, $u, 'IMAGEN_EDITOR', self::$EXTENSIONES_IMAGEN);\r
        });\r
        Http::json(['url' => '/api/imagenes/' . $a['clave_almacenamiento']], 201);\r
    }\r
\r
    /** Imagen suelta (fondo, portada, páginas). Cualquier usuario autenticado. */\r
    public static function subirImagenSuelta($p, $u)\r
    {\r
        $a = Db::transaccion(function () use ($u) {\r
            return self::guardar(null, $u, 'IMAGEN_EDITOR', self::$EXTENSIONES_IMAGEN);\r
        });\r
        Http::json(['url' => '/api/imagenes/' . $a['clave_almacenamiento']], 201);\r
    }\r
\r
    /** Imagen que pertenece a la persona (su foto de perfil): imagen sin RQ, con su propio límite de tamaño. */\r
    public static function guardarImagenPropia(array $actor, $maximo)\r
    {\r
        return Db::transaccion(function () use ($actor, $maximo) {\r
            return self::guardar(null, $actor, 'IMAGEN_EDITOR', self::$EXTENSIONES_IMAGEN, $maximo);\r
        });\r
    }\r
\r
    /** Borra una imagen guardada por su dirección ("/api/imagenes/<clave>"): fila lógica y archivo. No falla si ya no existe. */\r
    public static function borrarImagenPorUrl($url)\r
    {\r
        if (!preg_match('#^/api/imagenes/([0-9a-f-]{36})$#', (string) $url, $m)) return;\r
        $a = Db::una("SELECT * FROM adjuntos_rq WHERE clave_almacenamiento = ? AND tipo = 'IMAGEN_EDITOR' AND eliminado_en IS NULL", [$m[1]]);\r
        if (!$a) return;\r
        Db::ejecutar('UPDATE adjuntos_rq SET eliminado_en = NOW(6) WHERE id = ?', [$a['id']]);\r
        try {\r
            Almacenamiento::obtener()->eliminar($a['clave_almacenamiento']);\r
        } catch (Throwable $e) {\r
            error_log('No se pudo borrar la imagen anterior: ' . $e->getMessage());\r
        }\r
    }\r
\r
    public static function descargar($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        $a = Db::una('SELECT * FROM adjuntos_rq WHERE id = ? AND eliminado_en IS NULL', [$id]);\r
        if (!$a) throw NegocioException::noEncontrado('Adjunto', $id);\r
        self::enviar($a, 'attachment');\r
    }\r
\r
    /** Público a propósito: <img> no envía Bearer. La clave es un UUID v4 no adivinable. */\r
    public static function imagen($p, $u)\r
    {\r
        $clave = $p['clave'];\r
        $a = Db::una("SELECT * FROM adjuntos_rq WHERE clave_almacenamiento = ? AND tipo = 'IMAGEN_EDITOR' AND eliminado_en IS NULL", [$clave]);\r
        if (!$a) throw NegocioException::noEncontrado('Imagen', $clave);\r
        self::enviar($a, 'inline');\r
    }\r
\r
    public static function eliminar($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        Db::transaccion(function () use ($id, $u) {\r
            $a = Db::una('SELECT * FROM adjuntos_rq WHERE id = ? AND eliminado_en IS NULL FOR UPDATE', [$id]);\r
            if (!$a) throw NegocioException::noEncontrado('Adjunto', $id);\r
            if (!Permisos::gestor($u) && (int) $a['subido_por'] !== (int) $u['id']) {\r
                throw NegocioException::prohibido('Solo quien subió el archivo o un administrador puede eliminarlo');\r
            }\r
            Db::ejecutar('UPDATE adjuntos_rq SET eliminado_en = NOW(6) WHERE id = ?', [$id]);\r
            Almacenamiento::obtener()->eliminar($a['clave_almacenamiento']);\r
        });\r
        Http::sinContenido();\r
    }\r
\r
    // ----------------------------------------------------------------- internos\r
\r
    /** Valida el archivo subido, lo guarda en el almacenamiento y registra sus metadatos. */\r
    private static function guardar($rq, array $actor, $tipo, array $permitidas, $maximoPropio = null)\r
    {\r
        $f = $_FILES['archivo'] ?? null;\r
        $maximo = $maximoPropio ?? self::maxBytes();\r
        $grande = new NegocioException(413, 'ARCHIVO_GRANDE', 'El archivo supera el tamaño máximo permitido (' . (int) ($maximo / 1048576) . ' MB)');\r
        if ($f === null) {\r
            // post_max_size excedido: PHP descarta todo el cuerpo y no llega ningún archivo.\r
            if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) throw $grande;\r
            throw new NegocioException(400, 'ARCHIVO_REQUERIDO', 'Falta el archivo');\r
        }\r
        if ($f['error'] === UPLOAD_ERR_INI_SIZE || $f['error'] === UPLOAD_ERR_FORM_SIZE) throw $grande;\r
        if ($f['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) {\r
            throw NegocioException::invalido('ARCHIVO_VACIO', 'El archivo está vacío');\r
        }\r
        if ($f['size'] <= 0) throw NegocioException::invalido('ARCHIVO_VACIO', 'El archivo está vacío');\r
        if ($f['size'] > $maximo) throw $grande;\r
\r
        $nombre = self::limpiarNombre($f['name']);\r
        $ext = strtolower(pathinfo($nombre, PATHINFO_EXTENSION));\r
        if (!in_array($ext, $permitidas, true)) throw NegocioException::invalido('EXTENSION_NO_PERMITIDA', 'Tipo de archivo no permitido: .' . $ext);\r
\r
        // Los adjuntos de un RQ se ordenan por cuenta (cliente) y RQ; las imágenes del editor no llevan carpeta.\r
        $carpeta = null;\r
        if ($tipo === 'ADJUNTO' && $rq !== null) $carpeta = ($rq['cliente_nombre'] ?? 'sin-cliente') . '/' . $rq['codigo'];\r
        $clave = Almacenamiento::obtener()->guardar($f['tmp_name'], $carpeta, $nombre);\r
\r
        // Las imágenes se sirven inline: el tipo sale de la extensión validada, nunca del cliente (evita HTML disfrazado).\r
        $mime = $tipo === 'IMAGEN_EDITOR' ? self::mimeDeImagen($ext) : (!empty($f['type']) ? $f['type'] : 'application/octet-stream');\r
        $id = Db::insertar(\r
            'INSERT INTO adjuntos_rq (rq_id, nombre_archivo, clave_almacenamiento, tipo_mime, tamano_bytes, tipo, subido_por) VALUES (?, ?, ?, ?, ?, ?, ?)',\r
            [$rq === null ? null : $rq['id'], $nombre, $clave, mb_substr($mime, 0, 150), (int) $f['size'], $tipo, $actor['id']]\r
        );\r
        return Db::una('SELECT * FROM adjuntos_rq WHERE id = ?', [$id]);\r
    }\r
\r
    private static function enviar(array $a, $disposicion)\r
    {\r
        $contenido = Almacenamiento::obtener()->contenido($a['clave_almacenamiento']);\r
        $mime = preg_match('#^[\\w.+-]+/[\\w.+-]+$#', $a['tipo_mime']) ? $a['tipo_mime'] : 'application/octet-stream';\r
        $nombre = $a['nombre_archivo'];\r
        $ascii = preg_replace('/[^\\x20-\\x7e]/', '_', str_replace(['"', '\\\\'], '_', $nombre));\r
        http_response_code(200);\r
        header('Content-Type: ' . $mime);\r
        header('Content-Disposition: ' . $disposicion . '; filename="' . $ascii . '"; filename*=UTF-8\\'\\'' . rawurlencode($nombre));\r
        header('X-Content-Type-Options: nosniff');\r
        header('Cache-Control: private, max-age=3600');\r
        header('Content-Length: ' . strlen($contenido));\r
        echo $contenido;\r
        exit;\r
    }\r
\r
    private static function limpiarNombre($original)\r
    {\r
        $n = str_replace('\\\\', '/', $original === null ? 'archivo' : $original);\r
        $pos = strrpos($n, '/');\r
        if ($pos !== false) $n = substr($n, $pos + 1);\r
        $n = trim($n);\r
        if ($n === '') return 'archivo';\r
        return mb_strlen($n) > 255 ? mb_substr($n, -255) : $n;\r
    }\r
\r
    private static function mimeDeImagen($ext)\r
    {\r
        switch ($ext) {\r
            case 'png': return 'image/png';\r
            case 'gif': return 'image/gif';\r
            case 'webp': return 'image/webp';\r
            default: return 'image/jpeg';\r
        }\r
    }\r
}\r
`,Alertas_default=`<?php\r
\r
/**\r
 * Alertas de plazo: «vence mañana» y «vencido» (referencia: la fecha de fin que fijó el coordinador).\r
 * El hosting no tiene tareas programadas, así que se calculan AL CONSULTAR (al abrir la app, en el sondeo de eventos y en los\r
 * indicadores) con un freno: como mucho una revisión cada INTERVALO segundos por servidor. Cada alerta se guarda una sola vez\r
 * por RQ y plazo (si el coordinador cambia el plazo, la alerta puede volver a salir). Destinatarios: coordinadores y administradores.\r
 * Solo se avisa de vencimientos de los últimos 14 días (lo anterior se ve en Indicadores; así la primera revisión no inunda la campana).\r
 */\r
class Alertas\r
{\r
    const INTERVALO = 600; // segundos entre revisiones\r
    const POR_VENCER = 'RQ_POR_VENCER';\r
    const VENCIDO = 'RQ_VENCIDO';\r
    const SOPORTE_ESTANCADO = 'SOPORTE_ESTANCADO';\r
\r
    /** Revisa solo si tocó (barato: un stat de archivo). $forzar = ignorar el freno (indicadores, pruebas). */\r
    public static function revisar($forzar = false)\r
    {\r
        $marca = sys_get_temp_dir() . '/mintaka_alertas_' . md5(__DIR__);\r
        if (!$forzar && is_file($marca) && time() - (int) filemtime($marca) < self::INTERVALO) return 0;\r
        @touch($marca);\r
        return self::generar();\r
    }\r
\r
    public static function generar()\r
    {\r
        // GET_LOCK evita que dos peticiones simultáneas dupliquen las alertas\r
        if ((int) Db::valor("SELECT GET_LOCK('mintaka_alertas', 0)") !== 1) return 0;\r
        try {\r
            return self::generarBloqueado();\r
        } finally {\r
            Db::valor("SELECT RELEASE_LOCK('mintaka_alertas')");\r
        }\r
    }\r
\r
    private static function generarBloqueado()\r
    {\r
        $hoy = Util::hoy();\r
        $manana = date('Y-m-d', strtotime($hoy . ' +1 day'));\r
        $gestores = array_map('intval', array_column(Db::todas(\r
            "SELECT DISTINCT u.id FROM usuarios u JOIN usuario_roles ur ON ur.usuario_id = u.id JOIN roles r ON r.id = ur.rol_id\r
             WHERE u.activo = 1 AND r.codigo IN ('ADMIN', 'COORDINADOR')"\r
        ), 'id'));\r
        if (!$gestores) return 0;\r
\r
        $rqs = Db::todas(\r
            "SELECT r.id, r.codigo, r.titulo, r.fecha_fin, r.creado_por FROM requerimientos r JOIN estados e ON e.id = r.estado_actual_id\r
             WHERE r.eliminado_en IS NULL AND e.es_final = 0 AND r.fecha_fin >= ? AND r.fecha_fin <= ?",\r
            [date('Y-m-d', strtotime($hoy . ' -14 days')), $manana]\r
        );\r
        $nuevas = 0;\r
        foreach ($rqs as $rq) {\r
            $fin = $rq['fecha_fin'];\r
            if ($fin < $hoy) {\r
                $tipo = self::VENCIDO;\r
                $mensaje = $rq['codigo'] . ' venció el ' . Util::fechaCorta($fin) . ' y sigue sin terminar';\r
            } elseif ($fin === $manana) {\r
                $tipo = self::POR_VENCER;\r
                $mensaje = $rq['codigo'] . ' vence mañana (' . Util::fechaCorta($fin) . ')';\r
            } else {\r
                continue; // vence hoy: ya se avisó ayer\r
            }\r
            // una sola vez por RQ, tipo y plazo (el plazo va en el mensaje)\r
            if (Db::una('SELECT 1 FROM actividad WHERE rq_id = ? AND tipo = ? AND mensaje = ? LIMIT 1', [$rq['id'], $tipo, Util::recortar($mensaje, 400)])) continue;\r
            Db::ejecutar('INSERT INTO actividad (rq_id, tipo, mensaje, actor_id) VALUES (?, ?, ?, NULL)', [$rq['id'], $tipo, Util::recortar($mensaje, 400)]);\r
            foreach ($gestores as $uid) {\r
                Db::ejecutar('INSERT INTO notificaciones (usuario_id, rq_id, tipo, mensaje, actor_id) VALUES (?, ?, ?, ?, NULL)',\r
                    [$uid, $rq['id'], $tipo, Util::recortar($mensaje, 400)]);\r
            }\r
            $nuevas++;\r
        }\r
        return $nuevas + self::soportesEstancados($gestores);\r
    }\r
\r
    /**\r
     * Un soporte abierto 8 horas o más está «estancado» (y a las 24 h, más aún): avisa a coordinadores y administradores y a la\r
     * propia persona (puede haberlo olvidado abierto). Una sola vez por soporte y nivel (tabla soporte_avisos).\r
     */\r
    private static function soportesEstancados(array $gestores)\r
    {\r
        Soportes::asegurar();\r
        $nuevas = 0;\r
        $abiertos = Db::todas(\r
            'SELECT s.id, s.usuario_id, s.titulo, u.nombre, TIMESTAMPDIFF(MINUTE, s.inicio, NOW(6)) AS minutos\r
             FROM soportes s JOIN usuarios u ON u.id = s.usuario_id\r
             WHERE s.cierre IS NULL AND s.inicio <= NOW(6) - INTERVAL ' . Soportes::ESTANCADO_MIN . ' MINUTE AND u.activo = 1'\r
        );\r
        foreach ($abiertos as $s) {\r
            $niveles = ['H8' => 'más de 8 horas'];\r
            if ((int) $s['minutos'] >= Soportes::CRITICO_MIN) $niveles['DIA'] = 'más de 1 día';\r
            foreach ($niveles as $nivel => $cuanto) {\r
                if (Db::ejecutar('INSERT IGNORE INTO soporte_avisos (soporte_id, nivel) VALUES (?, ?)', [$s['id'], $nivel]) === 0) continue; // ya avisado\r
                $titulo = Util::recortar($s['titulo'], 120);\r
                $dueno = (int) $s['usuario_id'];\r
                $paraDueno = 'Tu soporte «' . $titulo . '» lleva ' . $cuanto . ' abierto. Si ya terminó, ciérralo (con la imagen del correo de cierre); si sigue trabado, avisa al coordinador desde «Mi trabajo».';\r
                $paraGestores = $s['nombre'] . ' lleva ' . $cuanto . ' con el soporte «' . $titulo . '»: está estancado, conviene revisarlo.';\r
                Db::ejecutar('INSERT INTO notificaciones (usuario_id, rq_id, tipo, mensaje, actor_id) VALUES (?, NULL, ?, ?, NULL)', [$dueno, self::SOPORTE_ESTANCADO, Util::recortar($paraDueno, 400)]);\r
                foreach ($gestores as $uid) {\r
                    if ($uid === $dueno) continue;\r
                    Db::ejecutar('INSERT INTO notificaciones (usuario_id, rq_id, tipo, mensaje, actor_id) VALUES (?, NULL, ?, ?, NULL)', [$uid, self::SOPORTE_ESTANCADO, Util::recortar($paraGestores, 400)]);\r
                }\r
                $nuevas++;\r
            }\r
        }\r
        return $nuevas;\r
    }\r
}\r
`,Almacenamiento_default=`<?php\r
\r
/** Fábrica del almacenamiento de binarios: disco local (desarrollo) o Azure Blob Storage (STORAGE_TIPO=azure-blob). */\r
class Almacenamiento\r
{\r
    private static $instancia = null;\r
\r
    public static function obtener()\r
    {\r
        if (self::$instancia === null) {\r
            self::$instancia = Config::get('STORAGE_TIPO', 'local') === 'azure-blob' ? new AlmacenamientoAzure() : new AlmacenamientoLocal();\r
        }\r
        return self::$instancia;\r
    }\r
\r
    public static function uuid()\r
    {\r
        $b = random_bytes(16);\r
        $b[6] = chr((ord($b[6]) & 0x0f) | 0x40);\r
        $b[8] = chr((ord($b[8]) & 0x3f) | 0x80);\r
        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($b), 4));\r
    }\r
}\r
`,AlmacenamientoAzure_default=`<?php\r
\r
/**\r
 * Azure Blob Storage por su API REST (sin SDK: así no depende de ninguna librería instalada en el servidor).\r
 * Contenedor PRIVADO; los archivos se ordenan como <cliente>/<RQ>/<id>-<nombre>. La clave guardada en la BD es la ruta del blob\r
 * (máx. 120 caracteres: por eso los tramos se recortan). Las imágenes sin carpeta (UUID) van a imagenes/<uuid>.\r
 */\r
class AlmacenamientoAzure\r
{\r
    const VERSION_API = '2020-10-02';\r
    const MAX_TRAMO = 30;\r
    const MAX_NOMBRE = 50;\r
\r
    private $cuenta;\r
    private $clave;\r
    private $sufijo;\r
    private $esquema;\r
    private $contenedor;\r
    private $contenedorListo = false;\r
\r
    public function __construct()\r
    {\r
        $cadena = (string) Config::get('AZURE_STORAGE_CONNECTION_STRING', '');\r
        $p = [];\r
        foreach (explode(';', $cadena) as $par) {\r
            $kv = explode('=', $par, 2);\r
            if (count($kv) === 2) $p[trim($kv[0])] = $kv[1]; // el valor (AccountKey) puede terminar en "=": solo se corta en el primero\r
        }\r
        if (empty($p['AccountName']) || empty($p['AccountKey'])) {\r
            throw new RuntimeException('STORAGE_TIPO=azure-blob requiere AZURE_STORAGE_CONNECTION_STRING (AccountName y AccountKey)');\r
        }\r
        $this->cuenta = $p['AccountName'];\r
        $this->clave = base64_decode($p['AccountKey'], true);\r
        $this->sufijo = $p['EndpointSuffix'] ?? 'core.windows.net';\r
        $this->esquema = $p['DefaultEndpointsProtocol'] ?? 'https';\r
        $this->contenedor = (string) Config::get('AZURE_STORAGE_CONTAINER', 'gestion-rq');\r
    }\r
\r
    /** @return string clave (ruta del blob) */\r
    public function guardar($rutaTemporal, $carpeta, $nombre)\r
    {\r
        $id = Almacenamiento::uuid();\r
        if ($carpeta === null || $carpeta === '') {\r
            $clave = $id;\r
        } else {\r
            $prefijo = self::limpiarRuta($carpeta) . '/' . substr($id, 0, 8) . '-';\r
            // La clave cabe en una columna de 120 caracteres: el nombre se recorta (conservando la extensión) hasta que quepa.\r
            $clave = $prefijo . self::limpiarNombre($nombre, min(self::MAX_NOMBRE, 120 - strlen($prefijo)));\r
        }\r
        $this->asegurarContenedor();\r
        $datos = file_get_contents($rutaTemporal);\r
        list($estado, , $cuerpo) = $this->peticion('PUT', $this->ruta($clave), $datos, ['x-ms-blob-type' => 'BlockBlob']);\r
        if ($estado !== 201) throw new RuntimeException("Azure Blob rechazó la subida (HTTP $estado): " . substr((string) $cuerpo, 0, 200));\r
        return $clave;\r
    }\r
\r
    public function contenido($clave)\r
    {\r
        list($estado, , $cuerpo) = $this->peticion('GET', $this->ruta($clave));\r
        if ($estado === 404) throw new NegocioException(404, 'NO_ENCONTRADO', 'Archivo no encontrado en el almacenamiento');\r
        if ($estado !== 200) throw new RuntimeException("Azure Blob no pudo leer el archivo (HTTP $estado)");\r
        return $cuerpo;\r
    }\r
\r
    public function eliminar($clave)\r
    {\r
        list($estado, , $cuerpo) = $this->peticion('DELETE', $this->ruta($clave));\r
        if ($estado !== 202 && $estado !== 404) throw new RuntimeException("Azure Blob no pudo eliminar el archivo (HTTP $estado): " . substr((string) $cuerpo, 0, 200));\r
    }\r
\r
    // ---------------------------------------------------------------- internos\r
\r
    private function asegurarContenedor()\r
    {\r
        if ($this->contenedorListo) return;\r
        // 201 = creado, 409 = ya existía. Privado por defecto (sin acceso público).\r
        list($estado, , $cuerpo) = $this->peticion('PUT', '/' . $this->contenedor, '', [], 'restype=container');\r
        if ($estado !== 201 && $estado !== 409) throw new RuntimeException("No se pudo preparar el contenedor de Azure (HTTP $estado): " . substr((string) $cuerpo, 0, 200));\r
        $this->contenedorListo = true;\r
    }\r
\r
    /** Una clave sin "/" es una imagen suelta (UUID): vive en la carpeta imagenes/. */\r
    private function ruta($clave)\r
    {\r
        $blob = strpos($clave, '/') !== false ? $clave : 'imagenes/' . $clave;\r
        return '/' . $this->contenedor . '/' . implode('/', array_map('rawurlencode', explode('/', $blob)));\r
    }\r
\r
    /** @return array [estado, cabeceras, cuerpo] */\r
    private function peticion($metodo, $ruta, $datos = '', array $extra = [], $consulta = '')\r
    {\r
        $fecha = gmdate('D, d M Y H:i:s') . ' GMT';\r
        $cabeceras = array_merge(['x-ms-date' => $fecha, 'x-ms-version' => self::VERSION_API], $extra);\r
        $largo = (string) strlen((string) $datos);\r
        if ($largo === '0') $largo = '';\r
\r
        ksort($cabeceras);\r
        $canonicas = '';\r
        foreach ($cabeceras as $k => $v) $canonicas .= strtolower($k) . ':' . trim($v) . "\\n";\r
        $recurso = '/' . $this->cuenta . $ruta;\r
        if ($consulta !== '') {\r
            $kv = explode('=', $consulta, 2);\r
            $recurso .= "\\n" . strtolower($kv[0]) . ':' . ($kv[1] ?? '');\r
        }\r
        $firmar = $metodo . "\\n\\n\\n" . $largo . "\\n\\n\\n\\n\\n\\n\\n\\n\\n" . $canonicas . $recurso;\r
        $firma = base64_encode(hash_hmac('sha256', $firmar, $this->clave, true));\r
\r
        $url = $this->esquema . '://' . $this->cuenta . '.blob.' . $this->sufijo . $ruta . ($consulta !== '' ? '?' . $consulta : '');\r
        // "Content-Type:" vacío evita que curl añada el suyo, que cambiaría lo que se firmó.\r
        $h = ['Authorization: SharedKey ' . $this->cuenta . ':' . $firma, 'Content-Length: ' . strlen((string) $datos), 'Content-Type:', 'Expect:'];\r
        foreach ($cabeceras as $k => $v) $h[] = "$k: $v";\r
\r
        $ch = curl_init($url);\r
        $recibidas = [];\r
        curl_setopt_array($ch, [\r
            CURLOPT_CUSTOMREQUEST => $metodo, CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => $h,\r
            CURLOPT_TIMEOUT => 60, CURLOPT_SSL_VERIFYPEER => true,\r
            CURLOPT_HEADERFUNCTION => function ($c, $linea) use (&$recibidas) {\r
                $partes = explode(':', $linea, 2);\r
                if (count($partes) === 2) $recibidas[strtolower(trim($partes[0]))] = trim($partes[1]);\r
                return strlen($linea);\r
            },\r
        ]);\r
        if ($metodo === 'PUT') curl_setopt($ch, CURLOPT_POSTFIELDS, (string) $datos);\r
        $cuerpo = curl_exec($ch);\r
        if ($cuerpo === false) {\r
            $err = curl_error($ch);\r
            curl_close($ch);\r
            throw new RuntimeException('No se pudo contactar con Azure Blob: ' . $err);\r
        }\r
        $estado = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);\r
        curl_close($ch);\r
        return [$estado, $recibidas, $cuerpo];\r
    }\r
\r
    private static function limpiarRuta($carpeta)\r
    {\r
        $tramos = [];\r
        foreach (explode('/', $carpeta) as $t) {\r
            $t = self::simplificar($t);\r
            if ($t !== '') $tramos[] = mb_substr($t, 0, self::MAX_TRAMO);\r
        }\r
        return $tramos ? implode('/', $tramos) : 'sin-clasificar';\r
    }\r
\r
    /** Conserva la extensión al recortar. */\r
    private static function limpiarNombre($nombre, $max)\r
    {\r
        $n = self::simplificar($nombre === null ? 'archivo' : $nombre);\r
        if ($n === '') $n = 'archivo';\r
        if (strlen($n) <= $max) return $n;\r
        $punto = strrpos($n, '.');\r
        $ext = ($punto !== false && $punto > 0 && strlen($n) - $punto <= 8) ? substr($n, $punto) : '';\r
        return substr($n, 0, max(1, $max - strlen($ext))) . $ext;\r
    }\r
\r
    /** Sin tildes ni caracteres raros: solo letras, números, punto, guion y guion bajo. */\r
    private static function simplificar($texto)\r
    {\r
        $t = trim((string) $texto);\r
        if (class_exists('Normalizer')) {\r
            $t = preg_replace('/\\p{M}+/u', '', Normalizer::normalize($t, Normalizer::FORM_D));\r
        } else {\r
            $t = strtr($t, ['á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ñ' => 'n', 'ü' => 'u',\r
                'Á' => 'A', 'É' => 'E', 'Í' => 'I', 'Ó' => 'O', 'Ú' => 'U', 'Ñ' => 'N', 'Ü' => 'U']);\r
        }\r
        return preg_replace('/^-+|-+$/', '', preg_replace('/[^A-Za-z0-9._-]+/', '-', $t));\r
    }\r
}\r
`,AlmacenamientoLocal_default=`<?php\r
\r
/** Guarda los archivos en una carpeta del servidor (desarrollo). Con Azure Blob configurado no se usa. */\r
class AlmacenamientoLocal\r
{\r
    private $raiz;\r
\r
    public function __construct()\r
    {\r
        $r = Config::get('STORAGE_ROOT', __DIR__ . '/../../storage');\r
        if (!is_dir($r)) @mkdir($r, 0775, true);\r
        $this->raiz = rtrim($r, '/\\\\');\r
    }\r
\r
    /** @return string clave opaca (UUID) */\r
    public function guardar($rutaTemporal, $carpeta, $nombre)\r
    {\r
        $clave = Almacenamiento::uuid();\r
        if (!@copy($rutaTemporal, $this->ruta($clave))) throw new RuntimeException('No se pudo guardar el archivo');\r
        return $clave;\r
    }\r
\r
    public function contenido($clave)\r
    {\r
        $r = $this->ruta($clave);\r
        if (!is_file($r)) throw new NegocioException(404, 'NO_ENCONTRADO', 'Archivo no encontrado en el almacenamiento');\r
        return file_get_contents($r);\r
    }\r
\r
    public function eliminar($clave)\r
    {\r
        $r = $this->ruta($clave);\r
        if (is_file($r)) @unlink($r);\r
    }\r
\r
    /** Las claves locales son UUID; se valida para impedir path traversal. */\r
    private function ruta($clave)\r
    {\r
        if (!preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/', $clave)) {\r
            throw new InvalidArgumentException('Clave de almacenamiento inválida');\r
        }\r
        return $this->raiz . DIRECTORY_SEPARATOR . $clave;\r
    }\r
}\r
`,Atencion_default=`<?php\r
\r
/**\r
 * Bandeja «Por atender» del coordinador y el administrador: lo que ESPERA una acción suya. A diferencia de una notificación (que se lee y\r
 * se va), un pendiente de esta bandeja no desaparece hasta que se resuelve: no se puede pasar por alto. La interfaz lo muestra como una\r
 * cuenta roja en el menú y un aviso en las pantallas principales.\r
 *   · Fases propuestas sin responsable (alguien dividió un RQ y falta asignar la parte).\r
 *   · RQs entregados a Calidad que falta confirmar como Terminados.\r
 *   · RQs pendientes sin asignar.\r
 *   · RQs con todas las fases finalizadas que aún no se entregaron a Calidad.\r
 */\r
class Atencion\r
{\r
    const LIMITE = 30;\r
\r
    public static function resumen($p, $u)\r
    {\r
        $l = self::LIMITE;\r
        $fases = Db::todas(\r
            "SELECT f.id, f.rq_id, f.numero, f.titulo, f.creado_en, r.codigo, r.titulo AS rq_titulo, u.nombre AS creador\r
             FROM rq_fases f JOIN requerimientos r ON r.id = f.rq_id AND r.eliminado_en IS NULL JOIN estados e ON e.id = r.estado_actual_id AND e.es_final = 0\r
             JOIN usuarios u ON u.id = f.creado_por WHERE f.estado = 'PENDIENTE' ORDER BY f.creado_en LIMIT $l"\r
        );\r
        $porConfirmar = Db::todas(\r
            "SELECT r.id, r.codigo, r.titulo, r.actualizado_en FROM requerimientos r JOIN estados e ON e.id = r.estado_actual_id\r
             WHERE r.eliminado_en IS NULL AND e.codigo = 'CALIDAD' ORDER BY r.actualizado_en LIMIT $l"\r
        );\r
        $sinAsignar = Db::todas(\r
            "SELECT r.id, r.codigo, r.titulo, r.creado_en FROM requerimientos r JOIN estados e ON e.id = r.estado_actual_id\r
             WHERE r.eliminado_en IS NULL AND e.es_inicial = 1 ORDER BY r.creado_en LIMIT $l"\r
        );\r
        $completas = Db::todas(\r
            "SELECT r.id, r.codigo, r.titulo, r.actualizado_en FROM requerimientos r JOIN estados e ON e.id = r.estado_actual_id\r
             WHERE r.eliminado_en IS NULL AND e.es_final = 0 AND e.codigo <> 'CALIDAD'\r
               AND EXISTS (SELECT 1 FROM rq_fases f WHERE f.rq_id = r.id)\r
               AND NOT EXISTS (SELECT 1 FROM rq_fases f WHERE f.rq_id = r.id AND f.estado <> 'FINALIZADO')\r
             ORDER BY r.actualizado_en LIMIT $l"\r
        );\r
        $rq = function ($f, $fechaCampo) {\r
            return ['id' => (int) $f['id'], 'codigo' => $f['codigo'], 'titulo' => $f['titulo'], 'desde' => Util::iso($f[$fechaCampo])];\r
        };\r
        $lista = [\r
            'fasesSinAsignar' => array_map(function ($f) {\r
                return ['faseId' => (int) $f['id'], 'rqId' => (int) $f['rq_id'], 'codigo' => $f['codigo'] . '-F' . (int) $f['numero'], 'titulo' => $f['titulo'],\r
                    'rqCodigo' => $f['codigo'], 'rqTitulo' => $f['rq_titulo'], 'propuestaPor' => $f['creador'], 'desde' => Util::iso($f['creado_en'])];\r
            }, $fases),\r
            'porConfirmar' => array_map(function ($f) use ($rq) { return $rq($f, 'actualizado_en'); }, $porConfirmar),\r
            'sinAsignar' => array_map(function ($f) use ($rq) { return $rq($f, 'creado_en'); }, $sinAsignar),\r
            'fasesCompletas' => array_map(function ($f) use ($rq) { return $rq($f, 'actualizado_en'); }, $completas),\r
        ];\r
        $total = 0;\r
        foreach ($lista as $l2) $total += count($l2);\r
        Http::json(array_merge(['total' => $total], $lista));\r
    }\r
}\r
`,Auth_default=`<?php\r
\r
/** Usuario autenticado de la petición actual y comprobación de roles. */\r
class Auth\r
{\r
    private static $actual = false;\r
\r
    /** @return array|null {id, correo, nombre, roles[]} */\r
    public static function actual()\r
    {\r
        if (self::$actual === false) {\r
            self::$actual = null;\r
            $h = Http::cabecera('Authorization');\r
            if ($h !== null && stripos($h, 'Bearer ') === 0) {\r
                $u = Jwt::validar(trim(substr($h, 7)));\r
                if ($u !== null) {\r
                    // El token solo identifica a la persona: sus roles y si sigue activa se leen de la base en cada petición,\r
                    // así un cambio de rol o una desactivación se notan al instante (no al caducar la sesión).\r
                    $f = Db::una('SELECT activo, nombre, correo FROM usuarios WHERE id = ?', [$u['id']]);\r
                    if ($f && Util::bool($f['activo'])) {\r
                        $u['nombre'] = $f['nombre'];\r
                        $u['correo'] = $f['correo'];\r
                        $u['roles'] = Usuarios::rolesDe([$u['id']])[$u['id']] ?? [];\r
                        self::$actual = $u;\r
                    }\r
                }\r
            }\r
        }\r
        return self::$actual;\r
    }\r
\r
    /** Identidad según el token, SIN consultar la base (para rutas muy frecuentes y no sensibles, como la presencia). */\r
    public static function ligera()\r
    {\r
        $h = Http::cabecera('Authorization');\r
        return ($h !== null && stripos($h, 'Bearer ') === 0) ? Jwt::validar(trim(substr($h, 7))) : null;\r
    }\r
\r
    /** 401 sin cuerpo si no hay sesión válida (igual que Spring Security). */\r
    public static function requerir()\r
    {\r
        $u = self::actual();\r
        if ($u === null) Http::sinContenido(401);\r
        return $u;\r
    }\r
\r
    public static function exigirRol(array $roles)\r
    {\r
        $u = self::requerir();\r
        if (!array_intersect($roles, $u['roles'])) {\r
            throw NegocioException::prohibido('No tienes permiso para esta acción');\r
        }\r
        return $u;\r
    }\r
\r
    public static function esAdmin(array $u)\r
    {\r
        return in_array('ADMIN', $u['roles'], true);\r
    }\r
}\r
`,AuthApi_default=`<?php\r
\r
/** Endpoints de /api/auth: qué métodos de acceso hay, login (desarrollo / Microsoft) y "quién soy". */\r
class AuthApi\r
{\r
    /** El login sin Microsoft solo existe si se pide y, si Microsoft está configurado, se desactiva solo. */\r
    private static function devActivo()\r
    {\r
        return Config::bool('DEV_LOGIN', false) && !Microsoft::habilitado();\r
    }\r
\r
    /**\r
     * Login tradicional: correo + contraseña. Convive con Microsoft 365 (se apaga solo con LOGIN_TRADICIONAL=false).\r
     *  - Quien tiene contraseña PERSONAL (la pone un administrador/coordinador) entra con ella.\r
     *  - Quien aún no la tiene entra con el código compartido ACCESO_PILOTO_CLAVE, si está configurado: NO verifica que el correo\r
     *    sea de quien lo escribe, solo que conoce el código. Al asignarle una contraseña personal, el código deja de servir para esa cuenta.\r
     */\r
    private static function loginTradicionalActivo()\r
    {\r
        return Config::bool('LOGIN_TRADICIONAL', true);\r
    }\r
\r
    public static function config($p, $u)\r
    {\r
        $ms = Microsoft::habilitado();\r
        $dev = self::devActivo();\r
        Http::json([\r
            'microsoft' => $ms,\r
            'dev' => $dev,\r
            'piloto' => self::loginTradicionalActivo(),\r
            'tenantId' => $ms ? (string) Config::get('AZURE_TENANT_ID') : null,\r
            'clientId' => $ms ? (string) Config::get('AZURE_CLIENT_ID') : null,\r
            // DEV_CORREOS (opcional, separados por coma) cambia los botones de acceso rápido; lo usa la demo en vivo.\r
            'correosDev' => $dev ? (Config::lista('DEV_CORREOS') ?: ['admin@dev.local', 'analista@dev.local', 'dev@dev.local', 'qa@dev.local']) : [],\r
        ]);\r
    }\r
\r
    public static function devLogin($p, $u)\r
    {\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('correo', true)->ok();\r
        if (!self::devActivo()) throw new NegocioException(404, 'NO_DISPONIBLE', 'Login de desarrollo deshabilitado');\r
        $usuario = Db::una('SELECT * FROM usuarios WHERE LOWER(correo) = ?', [Util::usuario($b->correo)]);\r
        if (!$usuario) throw new NegocioException(401, 'CREDENCIALES', 'Usuario no registrado');\r
        Http::json(self::abrirSesion($usuario));\r
    }\r
\r
    public static function piloto($p, $u)\r
    {\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('correo', true, 190)->usuario('correo')->texto('clave', true, 200)->ok();\r
        if (!self::loginTradicionalActivo()) throw new NegocioException(404, 'NO_DISPONIBLE', 'El acceso con contraseña no está habilitado');\r
        $correo = Util::usuario($b->correo);\r
\r
        // Freno a la fuerza bruta: por IP y por correo (8 fallos en 15 min bloquean).\r
        $claveIp = 'ip:' . Http::ipCliente();\r
        $claveCorreo = 'correo:' . $correo;\r
        self::limitarIntentos($claveIp, false);\r
        self::limitarIntentos($claveCorreo, false);\r
\r
        $usuario = Db::una('SELECT * FROM usuarios WHERE LOWER(correo) = ?', [$correo]);\r
        $hash = $usuario['password_hash'] ?? null; // la columna existe tras la migración V9; sin ella simplemente no hay contraseñas personales\r
        $compartido = (string) Config::get('ACCESO_PILOTO_CLAVE', '');\r
        if ($hash) {\r
            $ok = password_verify((string) $b->clave, $hash);\r
        } elseif (strlen($compartido) >= 8) {\r
            $ok = hash_equals($compartido, (string) $b->clave);\r
        } else {\r
            password_hash((string) $b->clave, PASSWORD_DEFAULT); // mismo tiempo de respuesta aunque el usuario no exista\r
            $ok = false;\r
        }\r
        if (!$ok) {\r
            self::limitarIntentos($claveIp, true);\r
            self::limitarIntentos($claveCorreo, true);\r
            usleep(400000);\r
            throw new NegocioException(401, 'CREDENCIALES', 'Usuario o contraseña incorrectos');\r
        }\r
\r
        if (!$usuario) {\r
            $local = explode('@', $correo)[0]; // $correo es el nombre de usuario (puede ser un correo o no)\r
            $nombre = mb_convert_case(trim(preg_replace('/[._-]+/', ' ', $local)), MB_CASE_TITLE);\r
            $usuario = self::aprovisionar(['correo' => $correo, 'nombre' => $nombre !== '' ? $nombre : $correo, 'oid' => null]);\r
        }\r
        self::asegurarAdminInicial($usuario);\r
        Http::json(self::abrirSesion($usuario));\r
    }\r
\r
    /** Freno a la fuerza bruta: 8 fallos en 15 minutos con la misma clave (IP o correo) bloquean ese acceso. */\r
    private static function limitarIntentos($clave, $falloNuevo)\r
    {\r
        $ruta = sys_get_temp_dir() . '/mintaka_piloto_' . md5($clave) . '.json';\r
        $ahora = time();\r
        $d = is_file($ruta) ? json_decode((string) @file_get_contents($ruta), true) : null;\r
        if (!is_array($d) || $ahora - ($d['desde'] ?? 0) > 900) $d = ['desde' => $ahora, 'n' => 0];\r
        if ($falloNuevo) {\r
            $d['n']++;\r
            @file_put_contents($ruta, json_encode($d), LOCK_EX);\r
        } elseif ($d['n'] >= 8) {\r
            $falta = max(1, ((int) $d['desde'] + 900) - $ahora);\r
            $texto = $falta >= 60 ? floor($falta / 60) . ' min ' . ($falta % 60) . ' s' : $falta . ' s';\r
            // «segundos» permite al navegador mostrar una cuenta regresiva\r
            throw new NegocioException(429, 'DEMASIADOS_INTENTOS', 'Demasiados intentos fallidos. Vuelve a intentarlo en ' . $texto . '.', ['segundos' => (string) $falta]);\r
        }\r
    }\r
\r
    public static function microsoft($p, $u)\r
    {\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('idToken', true)->ok();\r
        $id = Microsoft::validar($b->idToken);\r
\r
        $usuario = null;\r
        if (!empty($id['oid'])) $usuario = Db::una('SELECT * FROM usuarios WHERE azure_oid = ?', [$id['oid']]);\r
        if (!$usuario) $usuario = Db::una('SELECT * FROM usuarios WHERE LOWER(correo) = ?', [$id['correo']]);\r
        if (!$usuario) $usuario = self::aprovisionar($id);\r
\r
        if (empty($usuario['azure_oid']) && !empty($id['oid'])) {\r
            Db::ejecutar('UPDATE usuarios SET azure_oid = ? WHERE id = ?', [$id['oid'], $usuario['id']]);\r
            $usuario['azure_oid'] = $id['oid'];\r
        }\r
        self::asegurarAdminInicial($usuario);\r
        Http::json(self::abrirSesion($usuario));\r
    }\r
\r
    public static function yo($p, $u)\r
    {\r
        $roles = $u['roles'];\r
        sort($roles);\r
        Http::json(['id' => $u['id'], 'correo' => $u['correo'], 'nombre' => $u['nombre'], 'roles' => $roles, 'conClave' => self::tieneClavePersonal($u['id'])]);\r
    }\r
\r
    private static function tieneClavePersonal($id)\r
    {\r
        try {\r
            return Db::valor('SELECT password_hash IS NOT NULL FROM usuarios WHERE id = ?', [$id]) == 1;\r
        } catch (PDOException $e) {\r
            return false; // aún no se aplicó la migración V9\r
        }\r
    }\r
\r
    /** Cambiar MI contraseña: solo si ya tengo una personal (la primera la pone un administrador o coordinador) y conozco la actual. */\r
    public static function miClave($p, $u)\r
    {\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('actual', true, 200)->texto('nueva', true, 200)->ok();\r
        try {\r
            $hash = Db::valor('SELECT password_hash FROM usuarios WHERE id = ?', [$u['id']]);\r
        } catch (PDOException $e) {\r
            throw new NegocioException(503, 'MIGRACION_PENDIENTE', 'Falta ejecutar la migración V9 en la base de datos.');\r
        }\r
        if (!$hash) throw NegocioException::conflicto('SIN_CLAVE_PERSONAL', 'Tu cuenta aún no tiene contraseña personal: pídele a un administrador que te asigne una.');\r
        $clave = 'mi-clave:' . $u['id'];\r
        self::limitarIntentos($clave, false);\r
        if (!password_verify((string) $b->actual, $hash)) {\r
            self::limitarIntentos($clave, true);\r
            usleep(400000);\r
            // 422 y no 401: un 401 cerraría tu sesión en la pantalla\r
            throw NegocioException::invalido('CLAVE_ACTUAL_INCORRECTA', 'La contraseña actual no es correcta');\r
        }\r
        Usuarios::guardarClave((int) $u['id'], (string) $b->nueva);\r
        Http::sinContenido();\r
    }\r
\r
    private static function admins()\r
    {\r
        return array_map('mb_strtolower', Config::lista('ADMIN_EMAILS'));\r
    }\r
\r
    private static function aprovisionar(array $id)\r
    {\r
        // Con el acceso cerrado (AUTO_PROVISION=false) solo entran los pre-registrados; los correos de ADMIN_EMAILS siempre pueden (si no, una base nueva no tendría administrador).\r
        if (!Config::bool('AUTO_PROVISION', true) && !in_array($id['correo'], self::admins(), true)) {\r
            throw new NegocioException(403, 'USUARIO_NO_REGISTRADO',\r
                'Tu cuenta no está registrada en la plataforma. Pide a un administrador que te dé acceso.');\r
        }\r
        $codigoRol = in_array($id['correo'], self::admins(), true) ? 'ADMIN' : (string) Config::get('ROL_POR_DEFECTO', 'ANALISTA');\r
        $rolId = Db::valor('SELECT id FROM roles WHERE codigo = ?', [$codigoRol]);\r
        if (!$rolId) throw new RuntimeException('Rol inexistente: ' . $codigoRol);\r
        $uid = Db::transaccion(function () use ($id, $rolId) {\r
            $uid = Db::insertar('INSERT INTO usuarios (correo, nombre, azure_oid) VALUES (?, ?, ?)', [$id['correo'], $id['nombre'], $id['oid']]);\r
            Db::ejecutar('INSERT INTO usuario_roles (usuario_id, rol_id) VALUES (?, ?)', [$uid, $rolId]);\r
            return $uid;\r
        });\r
        return Usuarios::porId($uid);\r
    }\r
\r
    /** Quien figura en ADMIN_EMAILS es administrador aunque ya existiera con otro rol. */\r
    private static function asegurarAdminInicial(array $usuario)\r
    {\r
        if (!in_array(mb_strtolower($usuario['correo']), self::admins(), true)) return;\r
        $rolId = Db::valor('SELECT id FROM roles WHERE codigo = ?', ['ADMIN']);\r
        if ($rolId) Db::ejecutar('INSERT IGNORE INTO usuario_roles (usuario_id, rol_id) VALUES (?, ?)', [$usuario['id'], $rolId]);\r
    }\r
\r
    private static function abrirSesion(array $usuario)\r
    {\r
        if (!Util::bool($usuario['activo'])) throw new NegocioException(403, 'USUARIO_INACTIVO', 'Tu usuario está desactivado');\r
        Db::ejecutar('UPDATE usuarios SET ultimo_acceso = NOW(6) WHERE id = ?', [$usuario['id']]);\r
        $dto = Usuarios::dtos([$usuario])[0];\r
        $token = Jwt::emitir(['id' => $dto['id'], 'correo' => $dto['correo'], 'nombre' => $dto['nombre'], 'roles' => $dto['roles']]);\r
        return ['token' => $token, 'usuario' => $dto];\r
    }\r
}\r
`,Catalogos_default=`<?php\r
\r
/** Clientes y herramientas: lectura para todos; alta/edición para ADMIN, ANALISTA y COMERCIAL. */\r
class Catalogos\r
{\r
    private static function dto(array $f)\r
    {\r
        return ['id' => (int) $f['id'], 'nombre' => $f['nombre'], 'activo' => Util::bool($f['activo'])];\r
    }\r
\r
    private static function listar($tabla, $soloActivos)\r
    {\r
        Http::json(array_map([self::class, 'dto'],\r
            Db::todas("SELECT id, nombre, activo FROM $tabla " . ($soloActivos ? 'WHERE activo = 1 ' : '') . 'ORDER BY nombre ASC')));\r
    }\r
\r
    private static function crear($tabla, $que, $codigoDup, $msgDup)\r
    {\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('nombre', true)->ok();\r
        $nombre = trim($b->nombre);\r
        if (Db::una("SELECT id FROM $tabla WHERE LOWER(nombre) = ?", [mb_strtolower($nombre)])) {\r
            throw NegocioException::conflicto($codigoDup, $msgDup);\r
        }\r
        $id = Db::insertar("INSERT INTO $tabla (nombre) VALUES (?)", [$nombre]);\r
        Http::json(self::dto(Db::una("SELECT id, nombre, activo FROM $tabla WHERE id = ?", [$id])), 201);\r
    }\r
\r
    private static function editar($tabla, $que, $id)\r
    {\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('nombre', true)->ok();\r
        $fila = Db::una("SELECT id, nombre, activo FROM $tabla WHERE id = ?", [$id]);\r
        if (!$fila) throw NegocioException::noEncontrado($que, $id);\r
        $activo = isset($b->activo) ? ($b->activo ? 1 : 0) : (int) $fila['activo'];\r
        Db::ejecutar("UPDATE $tabla SET nombre = ?, activo = ? WHERE id = ?", [trim($b->nombre), $activo, $id]);\r
        Http::json(self::dto(Db::una("SELECT id, nombre, activo FROM $tabla WHERE id = ?", [$id])));\r
    }\r
\r
    public static function clientes($p, $u) { self::listar('clientes', Http::consultaBool('soloActivos', true)); }\r
\r
    public static function crearCliente($p, $u) { self::crear('clientes', 'Cliente', 'CLIENTE_DUPLICADO', 'Ya existe un cliente con ese nombre'); }\r
\r
    public static function editarCliente($p, $u) { self::editar('clientes', 'Cliente', (int) $p['id']); }\r
\r
    public static function herramientas($p, $u) { self::listar('herramientas', Http::consultaBool('soloActivas', true)); }\r
\r
    public static function crearHerramienta($p, $u) { self::crear('herramientas', 'Herramienta', 'HERRAMIENTA_DUPLICADA', 'Ya existe una herramienta con ese nombre'); }\r
\r
    public static function editarHerramienta($p, $u) { self::editar('herramientas', 'Herramienta', (int) $p['id']); }\r
}\r
`,Config_default=`<?php\r
\r
/**\r
 * Configuración: primero api/config.local.php (un array; NO va al repositorio), después variables de entorno.\r
 * Los nombres son los mismos que usaba el backend Java (DB_USER, JWT_SECRET, ADMIN_EMAILS…).\r
 */\r
class Config\r
{\r
    private static $archivo = null;\r
\r
    public static function get($clave, $defecto = null)\r
    {\r
        if (self::$archivo === null) {\r
            $ruta = __DIR__ . '/../config.local.php';\r
            self::$archivo = is_file($ruta) ? (array) require $ruta : [];\r
        }\r
        if (array_key_exists($clave, self::$archivo) && self::$archivo[$clave] !== '') {\r
            return self::$archivo[$clave];\r
        }\r
        $env = getenv($clave);\r
        return ($env !== false && $env !== '') ? $env : $defecto;\r
    }\r
\r
    public static function bool($clave, $defecto = false)\r
    {\r
        $v = self::get($clave);\r
        if ($v === null) return $defecto;\r
        return in_array(strtolower((string) $v), ['1', 'true', 'si', 'sí', 'yes', 'on'], true);\r
    }\r
\r
    public static function lista($clave)\r
    {\r
        $v = self::get($clave, '');\r
        return array_values(array_filter(array_map('trim', explode(',', (string) $v)), function ($x) { return $x !== ''; }));\r
    }\r
}\r
`,Db_default=`<?php\r
\r
/** Acceso a MySQL con PDO. Todo en UTC (los DATETIME de la base se guardan en UTC, igual que con el backend Java). */\r
class Db\r
{\r
    private static $pdo = null;\r
\r
    public static function pdo()\r
    {\r
        if (self::$pdo !== null) return self::$pdo;\r
\r
        if (self::esSqlite()) {\r
            // Demo en vivo (PHP en WebAssembly dentro del navegador): la misma API sobre un archivo SQLite. Ver DialectoSqlite.\r
            self::$pdo = DialectoSqlite::conectar(Config::get('DB_PATH', __DIR__ . '/../../datos/gestor_rq.sqlite'), [\r
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,\r
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,\r
            ]);\r
            return self::$pdo;\r
        }\r
\r
        $host = Config::get('DB_HOST', 'localhost');\r
        $puerto = Config::get('DB_PORT', '3306');\r
        $base = Config::get('DB_NAME', 'gestor_rq');\r
        $dsn = "mysql:host=$host;port=$puerto;dbname=$base;charset=utf8mb4";\r
        $opciones = [\r
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,\r
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,\r
            PDO::ATTR_EMULATE_PREPARES => false, // enteros nativos en los resultados\r
        ];\r
        if (Config::bool('DB_SSL', false)) {\r
            // Azure MySQL cifra la conexión; no se verifica el certificado del servidor (sin CA local).\r
            $opciones[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = false;\r
            $ca = Config::get('DB_SSL_CA');\r
            $opciones[PDO::MYSQL_ATTR_SSL_CA] = $ca ?: __FILE__;\r
        }\r
        self::$pdo = new PDO($dsn, Config::get('DB_USER', 'root'), Config::get('DB_PASSWORD', ''), $opciones);\r
        self::$pdo->exec("SET time_zone = '+00:00'");\r
        return self::$pdo;\r
    }\r
\r
    /** true si DB_DRIVER=sqlite (la demo en el navegador); por defecto, MySQL. */\r
    public static function esSqlite()\r
    {\r
        return strtolower((string) Config::get('DB_DRIVER', 'mysql')) === 'sqlite';\r
    }\r
\r
    /** Prepara y ejecuta. Con SQLite, traduce antes la consulta y adapta parámetros y errores. */\r
    private static function correr($sql, array $params)\r
    {\r
        if (!self::esSqlite()) {\r
            $st = self::pdo()->prepare($sql);\r
            $st->execute($params);\r
            return $st;\r
        }\r
        try {\r
            $st = self::pdo()->prepare(DialectoSqlite::traducir($sql));\r
            $st->execute(DialectoSqlite::parametros($params));\r
            return $st;\r
        } catch (PDOException $e) {\r
            throw DialectoSqlite::adaptarError($e);\r
        }\r
    }\r
\r
    /** @return array[] filas */\r
    public static function todas($sql, array $params = [])\r
    {\r
        return self::correr($sql, $params)->fetchAll();\r
    }\r
\r
    /** @return array|null primera fila */\r
    public static function una($sql, array $params = [])\r
    {\r
        $fila = self::correr($sql, $params)->fetch();\r
        return $fila === false ? null : $fila;\r
    }\r
\r
    /** @return mixed primera columna de la primera fila (null si no hay) */\r
    public static function valor($sql, array $params = [])\r
    {\r
        $fila = self::una($sql, $params);\r
        return $fila === null ? null : reset($fila);\r
    }\r
\r
    /** @return int filas afectadas */\r
    public static function ejecutar($sql, array $params = [])\r
    {\r
        return self::correr($sql, $params)->rowCount();\r
    }\r
\r
    /** @return int id autogenerado */\r
    public static function insertar($sql, array $params = [])\r
    {\r
        self::ejecutar($sql, $params);\r
        return (int) self::pdo()->lastInsertId();\r
    }\r
\r
    /** Ejecuta $fn dentro de una transacción; confirma si termina bien y revierte si lanza una excepción. */\r
    public static function transaccion(callable $fn)\r
    {\r
        $pdo = self::pdo();\r
        if ($pdo->inTransaction()) return $fn();\r
        $pdo->beginTransaction();\r
        try {\r
            $r = $fn();\r
            $pdo->commit();\r
            return $r;\r
        } catch (Throwable $e) {\r
            if ($pdo->inTransaction()) $pdo->rollBack();\r
            throw $e;\r
        }\r
    }\r
\r
    /** "?,?,?" para un IN (...). */\r
    public static function marcas(array $valores)\r
    {\r
        return implode(',', array_fill(0, count($valores), '?'));\r
    }\r
}\r
`,DialectoSqlite_default=`<?php\r
\r
/**\r
 * Permite que la API, escrita para MySQL, funcione también sobre SQLite (DB_DRIVER=sqlite).\r
 *\r
 * Para qué: la DEMO EN VIVO del portafolio corre esta misma API PHP dentro del navegador (PHP compilado a WebAssembly con\r
 * php-wasm). Ahí no hay servidor MySQL, pero sí SQLite. En vez de reescribir las consultas, se traducen al vuelo las pocas\r
 * construcciones propias de MySQL y se registran como funciones de SQLite las que faltan (NOW, TIMESTAMPDIFF, DATEDIFF…).\r
 *\r
 * No es un traductor general de SQL: cubre exactamente lo que usa esta API (lo verifica php/tests/escenario.php).\r
 */\r
class DialectoSqlite\r
{\r
    /** Clave de conflicto de cada tabla que usa INSERT … ON DUPLICATE KEY UPDATE (SQLite pide nombrarla). */\r
    const CLAVES_UPSERT = [\r
        'usuario_fotos' => 'usuario_id',\r
        'presencia' => 'usuario_id',\r
        'soporte_evidencias' => 'soporte_id',\r
        'rq_solicitud' => 'rq_id',\r
    ];\r
\r
    const UNIDADES = 'MICROSECOND|SECOND|MINUTE|HOUR|DAY|WEEK|MONTH|YEAR';\r
\r
    private static $cache = [];\r
\r
    /** Abre la base SQLite con las funciones de MySQL que la API necesita. */\r
    public static function conectar($ruta, array $opciones)\r
    {\r
        $pdo = new PDO('sqlite:' . $ruta, null, null, $opciones);\r
        $pdo->exec('PRAGMA foreign_keys = ON');\r
        $pdo->exec('PRAGMA busy_timeout = 5000');\r
        self::registrarFunciones($pdo);\r
        return $pdo;\r
    }\r
\r
    public static function registrarFunciones(PDO $pdo)\r
    {\r
        // Fecha y hora actual en UTC con microsegundos, como NOW(6) con time_zone = '+00:00'.\r
        $pdo->sqliteCreateFunction('NOW', function ($precision = 0) { return self::ahora((int) $precision); }, -1);\r
        $pdo->sqliteCreateFunction('CURDATE', function () { return gmdate('Y-m-d'); }, 0);\r
        $pdo->sqliteCreateFunction('SUMAR_INTERVALO', function ($fecha, $cantidad, $unidad) {\r
            return self::sumar($fecha, (int) $cantidad, $unidad);\r
        }, 3);\r
        $pdo->sqliteCreateFunction('TIMESTAMPDIFF', function ($unidad, $desde, $hasta) {\r
            if ($desde === null || $hasta === null) return null;\r
            $us = self::microsegundos($hasta) - self::microsegundos($desde);\r
            $div = ['MICROSECOND' => 1, 'SECOND' => 1e6, 'MINUTE' => 60e6, 'HOUR' => 3600e6, 'DAY' => 86400e6, 'WEEK' => 604800e6];\r
            if (!isset($div[$unidad])) throw new InvalidArgumentException("TIMESTAMPDIFF: unidad $unidad no soportada");\r
            // MySQL trunca hacia cero. MICROSECOND se devuelve como real: la API lo divide (… / 1000000) y en SQLite\r
            // entero / entero sería una división entera.\r
            return $unidad === 'MICROSECOND' ? (float) $us : (int) ($us / $div[$unidad]);\r
        }, 3);\r
        $pdo->sqliteCreateFunction('DATEDIFF', function ($a, $b) {\r
            if ($a === null || $b === null) return null;\r
            return (int) round((strtotime(substr($a, 0, 10) . ' UTC') - strtotime(substr($b, 0, 10) . ' UTC')) / 86400);\r
        }, 2);\r
        // Bloqueos con nombre: SQLite atiende una escritura a la vez, así que siempre se concede.\r
        $pdo->sqliteCreateFunction('GET_LOCK', function () { return 1; }, -1);\r
        $pdo->sqliteCreateFunction('RELEASE_LOCK', function () { return 1; }, -1);\r
        $pdo->sqliteCreateFunction('DATABASE', function () { return 'main'; }, 0);\r
    }\r
\r
    /** Convierte una consulta de MySQL a SQLite (con caché: la API repite las mismas consultas). */\r
    public static function traducir($sql)\r
    {\r
        if (isset(self::$cache[$sql])) return self::$cache[$sql];\r
        $original = $sql;\r
\r
        // Tablas que la API crea «si faltan»: en SQLite ya vienen en el esquema.\r
        if (preg_match('/^\\s*CREATE TABLE IF NOT EXISTS/i', $sql)) return self::$cache[$original] = 'SELECT 1';\r
\r
        // Consultas al catálogo de MySQL.\r
        if (stripos($sql, 'information_schema.KEY_COLUMN_USAGE') !== false && preg_match("/REFERENCED_TABLE_NAME = '(\\w+)'/", $sql, $m)) {\r
            $sql = "SELECT m.name AS t, f.\\"from\\" AS c FROM sqlite_master m JOIN pragma_foreign_key_list(m.name) f\r
                    WHERE m.type = 'table' AND f.\\"table\\" = '{$m[1]}'";\r
            return self::$cache[$original] = $sql;\r
        }\r
        if (stripos($sql, 'information_schema.tables') !== false) {\r
            return self::$cache[$original] = "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'";\r
        }\r
\r
        $sql = str_replace('\`', '"', $sql);\r
        // LIKE … ESCAPE '\\\\': en MySQL la barra escapa la barra (un carácter); en SQLite no, serían dos.\r
        $sql = str_replace("ESCAPE '\\\\\\\\'", "ESCAPE '\\\\'", $sql);\r
        $sql = preg_replace('/\\s+FOR UPDATE\\b/i', '', $sql);                  // SQLite bloquea la base entera al escribir\r
        $sql = preg_replace('/\\bINSERT IGNORE INTO\\b/i', 'INSERT OR IGNORE INTO', $sql);\r
        $sql = preg_replace('/\\b(?:CURRENT_TIMESTAMP|UTC_TIMESTAMP)\\((\\d*)\\)/i', 'NOW($1)', $sql);\r
        $sql = preg_replace('/(?<![\\w.])LEAST\\(/i', 'MIN(', $sql);            // MIN/MAX con varios argumentos = LEAST/GREATEST\r
        $sql = preg_replace('/(?<![\\w.])GREATEST\\(/i', 'MAX(', $sql);\r
        $sql = preg_replace('/\\bTIMESTAMPDIFF\\(\\s*(' . self::UNIDADES . ')\\s*,/i', "TIMESTAMPDIFF('$1',", $sql);\r
\r
        // fecha ± INTERVAL n UNIDAD  →  SUMAR_INTERVALO(fecha, ±n, 'UNIDAD')\r
        $sql = preg_replace_callback(\r
            '/(NOW\\(\\d*\\)|[A-Za-z_][\\w.]*)\\s*([+-])\\s*INTERVAL\\s+(\\d+|\\?)\\s+(' . self::UNIDADES . ')\\b/i',\r
            function ($m) {\r
                $n = $m[3] === '?' ? '?' : (int) $m[3];\r
                $signo = $m[2] === '-' ? '-' : '';\r
                $cantidad = $n === '?' ? ($signo ? '-(?)' : '?') : $signo . $n;\r
                return "SUMAR_INTERVALO({$m[1]}, $cantidad, '" . strtoupper($m[4]) . "')";\r
            },\r
            $sql\r
        );\r
\r
        // INSERT … ON DUPLICATE KEY UPDATE c = VALUES(c)  →  INSERT … ON CONFLICT(clave) DO UPDATE SET c = excluded.c\r
        if (stripos($sql, 'ON DUPLICATE KEY UPDATE') !== false) {\r
            if (!preg_match('/INSERT\\s+INTO\\s+"?(\\w+)"?/i', $sql, $m) || !isset(self::CLAVES_UPSERT[$m[1]])) {\r
                throw new RuntimeException('DialectoSqlite: falta la clave de conflicto para ' . ($m[1] ?? '?'));\r
            }\r
            $sql = preg_replace('/ON DUPLICATE KEY UPDATE/i', 'ON CONFLICT(' . self::CLAVES_UPSERT[$m[1]] . ') DO UPDATE SET', $sql);\r
            $sql = preg_replace('/\\bVALUES\\((\\w+)\\)/i', 'excluded.$1', $sql);\r
        }\r
\r
        return self::$cache[$original] = $sql;\r
    }\r
\r
    /**\r
     * Ajusta los parámetros a como los guarda MySQL: PDO envía true/false como "1"/"" y SQLite guardaría el texto vacío\r
     * en vez de 0.\r
     */\r
    public static function parametros(array $params)\r
    {\r
        foreach ($params as $k => $v) {\r
            if (is_bool($v)) $params[$k] = $v ? 1 : 0;\r
        }\r
        return $params;\r
    }\r
\r
    /**\r
     * La API reconoce algunos errores por su número de MySQL (errorInfo[1]). Se traducen los equivalentes de SQLite para\r
     * que el resto del código no tenga que saber qué base hay debajo.\r
     */\r
    public static function adaptarError(PDOException $e)\r
    {\r
        $msg = $e->getMessage();\r
        $codigo = null;\r
        if (stripos($msg, 'FOREIGN KEY constraint failed') !== false) $codigo = 1451;\r
        elseif (stripos($msg, 'UNIQUE constraint failed') !== false) $codigo = 1062;\r
        elseif (stripos($msg, 'no such table') !== false) $codigo = 1146;\r
        elseif (stripos($msg, 'no such column') !== false) $codigo = 1054;\r
        if ($codigo !== null) {\r
            $info = is_array($e->errorInfo) ? $e->errorInfo : ['23000', 0, $msg];\r
            $info[1] = $codigo;\r
            $e->errorInfo = $info;\r
        }\r
        return $e;\r
    }\r
\r
    // ------------------------------------------------------------------------------------------------ fechas\r
\r
    private static function ahora($precision)\r
    {\r
        $t = microtime(true);\r
        $base = gmdate('Y-m-d H:i:s', (int) $t);\r
        if ($precision <= 0) return $base;\r
        $fraccion = substr(sprintf('%06d', (int) (($t - floor($t)) * 1e6)), 0, min(6, $precision));\r
        return $base . '.' . $fraccion;\r
    }\r
\r
    /** "2026-12-04 10:20:30.123456" → microsegundos desde 1970 (UTC). */\r
    private static function microsegundos($fecha)\r
    {\r
        $fecha = (string) $fecha;\r
        $seg = strtotime(substr($fecha, 0, 19) . ' UTC');\r
        $us = 0;\r
        if (preg_match('/\\.(\\d+)$/', $fecha, $m)) $us = (int) str_pad(substr($m[1], 0, 6), 6, '0');\r
        return $seg * 1000000 + $us;\r
    }\r
\r
    private static function sumar($fecha, $cantidad, $unidad)\r
    {\r
        if ($fecha === null) return null;\r
        $fecha = (string) $fecha;\r
        $soloFecha = strlen($fecha) === 10;\r
        $fraccion = preg_match('/(\\.\\d+)$/', $fecha, $m) ? $m[1] : '';\r
        $d = new DateTime(substr($fecha, 0, 19), new DateTimeZone('UTC'));\r
        $mapa = ['SECOND' => 'second', 'MINUTE' => 'minute', 'HOUR' => 'hour', 'DAY' => 'day', 'WEEK' => 'week', 'MONTH' => 'month', 'YEAR' => 'year'];\r
        if ($unidad === 'MICROSECOND') {\r
            $us = self::microsegundos($fecha) + $cantidad;\r
            $seg = intdiv($us, 1000000);\r
            return gmdate('Y-m-d H:i:s', $seg) . '.' . sprintf('%06d', $us - $seg * 1000000);\r
        }\r
        $d->modify(($cantidad >= 0 ? '+' : '') . $cantidad . ' ' . $mapa[$unidad]);\r
        return $soloFecha ? $d->format('Y-m-d') : $d->format('Y-m-d H:i:s') . $fraccion;\r
    }\r
}\r
`,Eliminacion_default=`<?php\r
\r
/** Eliminación de RQs: solicitud → aprobación del admin (con resumen de lo que se pierde) → papelera → restauración. */\r
class Eliminacion\r
{\r
    private static function recortar($s)\r
    {\r
        $t = Util::textoONulo($s);\r
        return $t === null ? null : mb_substr($t, 0, 500);\r
    }\r
\r
    private static function rqCrudo($id)\r
    {\r
        $rq = Db::una('SELECT * FROM requerimientos WHERE id = ?', [$id]);\r
        if (!$rq) throw NegocioException::noEncontrado('Requerimiento', $id);\r
        return $rq;\r
    }\r
\r
    /** Qué documentación y actividad tiene el RQ: lo que el admin debe ver antes de confirmar. */\r
    public static function impacto($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        $rq = Rqs::cargar($id);\r
        $extracto = Db::valor('SELECT resumen_texto FROM rq_contenidos WHERE rq_id = ?', [$id]);\r
        $notas = Db::todas('SELECT icono, titulo FROM paginas WHERE rq_id = ? AND eliminado_en IS NULL ORDER BY actualizado_en DESC', [$id]);\r
        $chk = Db::una('SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN hecho = 1 THEN 1 ELSE 0 END), 0) AS hechos FROM rq_checklist WHERE rq_id = ?', [$id]);\r
        Http::json([\r
            'rqId' => $id,\r
            'codigo' => $rq['codigo'],\r
            'titulo' => $rq['titulo'],\r
            'tieneEspecificacion' => $extracto !== null && trim($extracto) !== '',\r
            'extracto' => $extracto,\r
            'notas' => count($notas),\r
            'tituloNotas' => array_slice(array_map(function ($n) { return ($n['icono'] === null ? '' : $n['icono'] . ' ') . $n['titulo']; }, $notas), 0, 10),\r
            'adjuntos' => (int) Db::valor("SELECT COUNT(*) FROM adjuntos_rq WHERE rq_id = ? AND eliminado_en IS NULL AND tipo = 'ADJUNTO'", [$id]),\r
            'comentarios' => (int) Db::valor('SELECT COUNT(*) FROM rq_comentarios WHERE rq_id = ? AND eliminado_en IS NULL', [$id]),\r
            'checklistTotal' => (int) $chk['total'],\r
            'checklistHechos' => (int) $chk['hechos'],\r
            'responsables' => (int) Db::valor('SELECT COUNT(*) FROM rq_responsables WHERE rq_id = ?', [$id]),\r
            'solicitudPendiente' => Db::una("SELECT 1 FROM solicitudes_eliminacion WHERE rq_id = ? AND estado = 'PENDIENTE' LIMIT 1", [$id]) !== null,\r
        ]);\r
    }\r
\r
    public static function solicitar($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('motivo', true, 500)->ok();\r
        if (Permisos::gestor($u)) throw NegocioException::invalido('ES_GESTOR', 'Como administrador o coordinador puedes eliminar el RQ directamente');\r
        $sid = Db::transaccion(function () use ($id, $b, $u) {\r
            $rq = Rqs::cargar($id);\r
            if (!Db::una('SELECT 1 FROM rq_responsables WHERE rq_id = ? AND usuario_id = ?', [$id, $u['id']])) {\r
                throw NegocioException::prohibido('Solo quien está asignado a este RQ puede solicitar su eliminación');\r
            }\r
            if (Db::una("SELECT 1 FROM solicitudes_eliminacion WHERE rq_id = ? AND estado = 'PENDIENTE' LIMIT 1", [$id])) {\r
                throw NegocioException::conflicto('SOLICITUD_PENDIENTE', 'Ya hay una solicitud de eliminación pendiente para este RQ');\r
            }\r
            $motivo = mb_substr(trim($b->motivo), 0, 500);\r
            $sid = Db::insertar('INSERT INTO solicitudes_eliminacion (rq_id, solicitante_id, motivo) VALUES (?, ?, ?)', [$id, $u['id'], $motivo]);\r
            Notificador::avisar($rq, 'SOLICITUD_ELIMINACION', $u['nombre'] . ' solicitó eliminar ' . $rq['codigo'] . ': ' . $motivo, $u, array_merge(Usuarios::idsPorRol('ADMIN'), Usuarios::idsPorRol('COORDINADOR')));\r
            return $sid;\r
        });\r
        Http::json(self::dtos([Db::una('SELECT * FROM solicitudes_eliminacion WHERE id = ?', [$sid])])[0], 201);\r
    }\r
\r
    public static function listar($p, $u)\r
    {\r
        $estado = Http::consulta('estado', 'PENDIENTE');\r
        if ($estado === 'PENDIENTE') {\r
            $filas = Db::todas("SELECT * FROM solicitudes_eliminacion WHERE estado = 'PENDIENTE' ORDER BY creado_en DESC");\r
        } else {\r
            $filas = Db::todas("SELECT * FROM solicitudes_eliminacion WHERE estado <> 'PENDIENTE' ORDER BY resuelto_en DESC LIMIT 50");\r
        }\r
        Http::json(self::dtos($filas));\r
    }\r
\r
    public static function aprobar($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('comentario', false, 500)->ok();\r
        Db::transaccion(function () use ($id, $b, $u) {\r
            $s = self::pendiente($id);\r
            $rq = self::rqCrudo((int) $s['rq_id']);\r
            Db::ejecutar("UPDATE solicitudes_eliminacion SET estado = 'APROBADA', resuelto_por = ?, resuelto_en = NOW(6), comentario_admin = ? WHERE id = ?",\r
                [$u['id'], self::recortar($b->comentario ?? null), $id]);\r
            if ($rq['eliminado_en'] === null) Rqs::eliminarEnTransaccion((int) $rq['id'], $u);\r
            Notificador::avisar($rq, 'SOLICITUD_RESUELTA', $u['nombre'] . ' aprobó tu solicitud: ' . $rq['codigo'] . ' fue eliminado', $u, [(int) $s['solicitante_id']]);\r
        });\r
        Http::json(self::dtos([Db::una('SELECT * FROM solicitudes_eliminacion WHERE id = ?', [$id])])[0]);\r
    }\r
\r
    public static function rechazar($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('comentario', false, 500)->ok();\r
        Db::transaccion(function () use ($id, $b, $u) {\r
            $s = self::pendiente($id);\r
            $rq = self::rqCrudo((int) $s['rq_id']);\r
            $comentario = self::recortar($b->comentario ?? null);\r
            Db::ejecutar("UPDATE solicitudes_eliminacion SET estado = 'RECHAZADA', resuelto_por = ?, resuelto_en = NOW(6), comentario_admin = ? WHERE id = ?",\r
                [$u['id'], $comentario, $id]);\r
            $nota = $comentario === null ? '' : ' — «' . $comentario . '»';\r
            Notificador::avisar($rq, 'SOLICITUD_RESUELTA', $u['nombre'] . ' rechazó tu solicitud de eliminar ' . $rq['codigo'] . $nota, $u, [(int) $s['solicitante_id']]);\r
        });\r
        Http::json(self::dtos([Db::una('SELECT * FROM solicitudes_eliminacion WHERE id = ?', [$id])])[0]);\r
    }\r
\r
    // ------------------------------------------------------------------ papelera\r
\r
    public static function papelera($p, $u)\r
    {\r
        $filas = Db::todas('SELECT r.id, r.codigo, r.titulo, e.nombre AS estado, r.eliminado_en FROM requerimientos r JOIN estados e ON e.id = r.estado_actual_id WHERE r.eliminado_en IS NOT NULL ORDER BY r.eliminado_en DESC');\r
        Http::json(array_map(function ($r) {\r
            return ['id' => (int) $r['id'], 'codigo' => $r['codigo'], 'titulo' => $r['titulo'], 'estado' => $r['estado'], 'eliminadoEn' => Util::iso($r['eliminado_en'])];\r
        }, $filas));\r
    }\r
\r
    public static function restaurar($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        Db::transaccion(function () use ($id, $u) {\r
            $rq = self::rqCrudo($id);\r
            if ($rq['eliminado_en'] === null) throw NegocioException::invalido('NO_ELIMINADO', 'El RQ no está en la papelera');\r
            Db::ejecutar('UPDATE requerimientos SET eliminado_en = NULL, version = version + 1 WHERE id = ?', [$id]);\r
            Notificador::cambio($rq, 'RQ_RESTAURADO', $u['nombre'] . ' restauró ' . $rq['codigo'] . ' desde la papelera', $u, true);\r
        });\r
        Http::sinContenido();\r
    }\r
\r
    // ------------------------------------------------------------------ helpers\r
\r
    private static function pendiente($id)\r
    {\r
        $s = Db::una('SELECT * FROM solicitudes_eliminacion WHERE id = ? FOR UPDATE', [$id]);\r
        if (!$s) throw NegocioException::noEncontrado('Solicitud', $id);\r
        if ($s['estado'] !== 'PENDIENTE') throw NegocioException::conflicto('YA_RESUELTA', 'La solicitud ya fue resuelta');\r
        return $s;\r
    }\r
\r
    private static function dtos(array $lista)\r
    {\r
        if (!$lista) return [];\r
        $rqIds = array_values(array_unique(array_map('intval', array_column($lista, 'rq_id'))));\r
        $rqs = [];\r
        foreach (Db::todas('SELECT id, codigo, titulo FROM requerimientos WHERE id IN (' . Db::marcas($rqIds) . ')', $rqIds) as $r) $rqs[(int) $r['id']] = $r;\r
        $uids = [];\r
        foreach ($lista as $s) {\r
            $uids[(int) $s['solicitante_id']] = true;\r
            if ($s['resuelto_por'] !== null) $uids[(int) $s['resuelto_por']] = true;\r
        }\r
        $uids = array_keys($uids);\r
        $nombres = [];\r
        foreach (Db::todas('SELECT id, nombre FROM usuarios WHERE id IN (' . Db::marcas($uids) . ')', $uids) as $r) $nombres[(int) $r['id']] = $r['nombre'];\r
\r
        return array_map(function ($s) use ($rqs, $nombres) {\r
            $r = $rqs[(int) $s['rq_id']] ?? null;\r
            return [\r
                'id' => (int) $s['id'], 'rqId' => (int) $s['rq_id'],\r
                'rqCodigo' => $r ? $r['codigo'] : '?', 'rqTitulo' => $r ? $r['titulo'] : '?',\r
                'solicitante' => $nombres[(int) $s['solicitante_id']] ?? '?', 'motivo' => $s['motivo'], 'estado' => $s['estado'],\r
                'resueltoPor' => $s['resuelto_por'] === null ? null : ($nombres[(int) $s['resuelto_por']] ?? null),\r
                'comentarioAdmin' => $s['comentario_admin'],\r
                'creadoEn' => Util::iso($s['creado_en']), 'resueltoEn' => Util::iso($s['resuelto_en']),\r
            ];\r
        }, $lista);\r
    }\r
}\r
`,Fases_default=`<?php\r
\r
/**\r
 * Fases de un RQ: partes ligeras con su propio responsable, fechas y estado (p. ej. «Móvil» y «Web» de una cuenta nueva).\r
 * Quien atiende el RQ (o el coordinador) PROPONE fases; solo el coordinador/administrador las ASIGNA (responsable + inicio + fin).\r
 * Una fase sin responsable genera un aviso persistente al coordinador y queda en su bandeja «Por atender» hasta que la asigne.\r
 * Estados: PENDIENTE (sin responsable) → ASIGNADO → EN_DESARROLLO → FINALIZADO. El RQ padre NO cambia solo de estado:\r
 * cuando todas las fases se finalizan se avisa al coordinador para que se entregue/confirme el RQ.\r
 */\r
class Fases\r
{\r
    const ESTADOS = ['PENDIENTE', 'ASIGNADO', 'EN_DESARROLLO', 'FINALIZADO'];\r
\r
    const SELECT = 'SELECT f.*, r.codigo AS rq_codigo, r.titulo AS rq_titulo, h.nombre AS herramienta_nombre, u.nombre AS responsable_nombre,\r
            cl.id AS cliente_id, cl.nombre AS cliente_nombre\r
        FROM rq_fases f JOIN requerimientos r ON r.id = f.rq_id AND r.eliminado_en IS NULL\r
        LEFT JOIN herramientas h ON h.id = f.herramienta_id LEFT JOIN usuarios u ON u.id = f.responsable_id LEFT JOIN clientes cl ON cl.id = r.cliente_id';\r
\r
    public static function dto(array $f)\r
    {\r
        return [\r
            'id' => (int) $f['id'],\r
            'rqId' => (int) $f['rq_id'],\r
            'rqCodigo' => $f['rq_codigo'],\r
            'rqTitulo' => $f['rq_titulo'],\r
            'cliente' => $f['cliente_id'] === null ? null : ['id' => (int) $f['cliente_id'], 'nombre' => $f['cliente_nombre']],\r
            'numero' => (int) $f['numero'],\r
            'codigo' => $f['rq_codigo'] . '-F' . (int) $f['numero'],\r
            'titulo' => $f['titulo'],\r
            'herramienta' => $f['herramienta_id'] === null ? null : ['id' => (int) $f['herramienta_id'], 'nombre' => $f['herramienta_nombre']],\r
            'responsable' => $f['responsable_id'] === null ? null : ['usuarioId' => (int) $f['responsable_id'], 'nombre' => $f['responsable_nombre']],\r
            'fechaInicio' => $f['fecha_inicio'],\r
            'fechaFin' => $f['fecha_fin'],\r
            'estado' => $f['estado'],\r
            'creadoPorId' => (int) $f['creado_por'],\r
            'creadoEn' => Util::iso($f['creado_en']),\r
            'terminadoEn' => Util::iso($f['terminado_en']),\r
        ];\r
    }\r
\r
    private static function cargar($rqId, $faseId)\r
    {\r
        $f = Db::una(self::SELECT . ' WHERE f.id = ? AND f.rq_id = ?', [$faseId, $rqId]);\r
        if (!$f) throw NegocioException::noEncontrado('Fase', $faseId);\r
        return $f;\r
    }\r
\r
    private static function gestores()\r
    {\r
        return array_values(array_unique(array_merge(Usuarios::idsPorRol('COORDINADOR'), Usuarios::idsPorRol('ADMIN'))));\r
    }\r
\r
    /** GET /api/rqs/{rqId}/fases */\r
    public static function listar($p, $u)\r
    {\r
        $rq = Rqs::cargar((int) $p['rqId']);\r
        $filas = Db::todas(self::SELECT . ' WHERE f.rq_id = ? ORDER BY f.numero', [$rq['id']]);\r
        Http::json(array_map([self::class, 'dto'], $filas));\r
    }\r
\r
    /** GET /api/fases?responsableId=&incluirFinalizadas=: las fases de una persona (cada quien ve las suyas; el coordinador, las de cualquiera). */\r
    public static function deUsuario($p, $u)\r
    {\r
        $quien = Permisos::gestor($u) && Http::consulta('responsableId') !== null ? (int) Http::consulta('responsableId') : (int) $u['id'];\r
        $params = [$quien];\r
        $estados = "f.estado IN ('ASIGNADO', 'EN_DESARROLLO')";\r
        if (Http::consultaBool('incluirFinalizadas', true)) {\r
            $estados = "($estados OR (f.estado = 'FINALIZADO' AND f.terminado_en >= ?))";\r
            $params[] = date('Y-m-d H:i:s', strtotime('-30 days'));\r
        }\r
        $filas = Db::todas(self::SELECT . " WHERE f.responsable_id = ? AND $estados ORDER BY f.fecha_fin IS NULL, f.fecha_fin, f.id LIMIT 200", $params);\r
        Http::json(array_map([self::class, 'dto'], $filas));\r
    }\r
\r
    /** POST /api/rqs/{rqId}/fases {titulo, herramientaId?, responsableId?, fechaInicio?, fechaFin?} (responsable y fechas solo si quien lo crea es coordinador/admin). */\r
    public static function crear($p, $u)\r
    {\r
        $rqId = (int) $p['rqId'];\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('titulo', true, 255)->ok();\r
        $rq = Rqs::cargar($rqId);\r
        if (!Permisos::gestor($u) && !Permisos::puedeAtender($rq, $u)) {\r
            throw NegocioException::prohibido('Solo el coordinador o quien atiende este RQ puede dividirlo en fases');\r
        }\r
        if (Util::bool($rq['e_es_final'])) throw NegocioException::invalido('RQ_CERRADO', 'Un RQ terminado no se divide en fases');\r
        $herramientaId = self::herramienta($b->herramientaId ?? null);\r
        $gestor = Permisos::gestor($u);\r
        $responsableId = $gestor && !empty($b->responsableId) ? (int) $b->responsableId : null;\r
        $inicio = $gestor ? Util::fecha($b->fechaInicio ?? null, 'fechaInicio') : null;\r
        $fin = $gestor ? Util::fecha($b->fechaFin ?? null, 'fechaFin') : null;\r
        if ($responsableId !== null) self::validarAsignacion($responsableId, $inicio, $fin);\r
\r
        $id = Db::transaccion(function () use ($rqId, $b, $u, $herramientaId, $responsableId, $inicio, $fin) {\r
            $rq = Rqs::cargarParaEscribir($rqId); // serializa la numeración de fases del RQ\r
            $numero = 1 + (int) Db::valor('SELECT COALESCE(MAX(numero), 0) FROM rq_fases WHERE rq_id = ?', [$rqId]);\r
            $titulo = trim($b->titulo);\r
            $id = Db::insertar(\r
                'INSERT INTO rq_fases (rq_id, numero, titulo, herramienta_id, responsable_id, fecha_inicio, fecha_fin, estado, creado_por) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',\r
                [$rqId, $numero, $titulo, $herramientaId, $responsableId, $inicio, $fin, $responsableId === null ? 'PENDIENTE' : 'ASIGNADO', $u['id']]\r
            );\r
            $codigo = $rq['codigo'] . '-F' . $numero;\r
            if ($responsableId === null) {\r
                // el aviso que el coordinador no puede pasar por alto: notificación persistente + bandeja «Por atender»\r
                Notificador::avisar($rq, 'FASE_NUEVA', $u['nombre'] . ' dividió ' . $rq['codigo'] . ': nueva fase ' . $codigo . ' «' . $titulo . '» — falta asignarla', $u, self::gestores());\r
            } else {\r
                self::avisarAsignacion($rq, $codigo, $titulo, $responsableId, $inicio, $fin, $u);\r
            }\r
            return $id;\r
        });\r
        Http::json(self::dto(self::cargar($rqId, $id)), 201);\r
    }\r
\r
    /** PUT /api/rqs/{rqId}/fases/{faseId} {titulo, herramientaId}: datos de la fase (no su responsable ni fechas). */\r
    public static function actualizar($p, $u)\r
    {\r
        $rqId = (int) $p['rqId'];\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('titulo', true, 255)->ok();\r
        $rq = Rqs::cargar($rqId);\r
        if (!Permisos::gestor($u) && !Permisos::puedeAtender($rq, $u)) throw NegocioException::prohibido('No puedes modificar las fases de este RQ');\r
        $f = self::cargar($rqId, (int) $p['faseId']);\r
        Db::ejecutar('UPDATE rq_fases SET titulo = ?, herramienta_id = ? WHERE id = ?', [trim($b->titulo), self::herramienta($b->herramientaId ?? null), $f['id']]);\r
        Http::json(self::dto(self::cargar($rqId, (int) $f['id'])));\r
    }\r
\r
    /** PUT /api/rqs/{rqId}/fases/{faseId}/asignacion {responsableId|null, fechaInicio, fechaFin}: solo coordinador/administrador (la ruta lo exige). */\r
    public static function asignar($p, $u)\r
    {\r
        $rqId = (int) $p['rqId'];\r
        $b = Http::cuerpo();\r
        $responsableId = empty($b->responsableId) ? null : (int) $b->responsableId;\r
        $inicio = Util::fecha($b->fechaInicio ?? null, 'fechaInicio');\r
        $fin = Util::fecha($b->fechaFin ?? null, 'fechaFin');\r
        if ($responsableId !== null) self::validarAsignacion($responsableId, $inicio, $fin);\r
        Db::transaccion(function () use ($rqId, $p, $u, $responsableId, $inicio, $fin) {\r
            $rq = Rqs::cargarParaEscribir($rqId);\r
            $f = self::cargar($rqId, (int) $p['faseId']);\r
            if ($f['estado'] === 'FINALIZADO') throw NegocioException::invalido('FASE_FINALIZADA', 'Una fase finalizada no se reasigna: reábrela primero');\r
            $codigo = $rq['codigo'] . '-F' . (int) $f['numero'];\r
            if ($responsableId === null) {\r
                Db::ejecutar("UPDATE rq_fases SET responsable_id = NULL, estado = 'PENDIENTE' WHERE id = ?", [$f['id']]);\r
                Notificador::cambio($rq, 'FASE_ESTADO', "$codigo quedó sin responsable (" . $u['nombre'] . ')', $u, false);\r
                return;\r
            }\r
            $estado = $f['estado'] === 'PENDIENTE' ? 'ASIGNADO' : $f['estado'];\r
            Db::ejecutar('UPDATE rq_fases SET responsable_id = ?, fecha_inicio = ?, fecha_fin = ?, estado = ? WHERE id = ?', [$responsableId, $inicio, $fin, $estado, $f['id']]);\r
            if ((int) $f['responsable_id'] !== $responsableId) self::avisarAsignacion($rq, $codigo, $f['titulo'], $responsableId, $inicio, $fin, $u);\r
            else Notificador::cambio($rq, 'FASE_ESTADO', "$codigo: nuevas fechas " . Util::fechaCorta($inicio) . ' al ' . Util::fechaCorta($fin), $u, false);\r
        });\r
        Http::json(self::dto(self::cargar($rqId, (int) $p['faseId'])));\r
    }\r
\r
    /** POST /api/rqs/{rqId}/fases/{faseId}/estado {estado}: lo mueve su responsable o el coordinador/administrador. */\r
    public static function estado($p, $u)\r
    {\r
        $rqId = (int) $p['rqId'];\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('estado', true, 20)->ok();\r
        $destino = $b->estado;\r
        if (!in_array($destino, self::ESTADOS, true)) throw NegocioException::invalido('ESTADO_INVALIDO', 'Estado de fase desconocido');\r
        Db::transaccion(function () use ($rqId, $p, $u, $destino) {\r
            $rq = Rqs::cargarParaEscribir($rqId);\r
            $f = self::cargar($rqId, (int) $p['faseId']);\r
            $gestor = Permisos::gestor($u);\r
            if (!$gestor && (int) $f['responsable_id'] !== (int) $u['id']) throw NegocioException::prohibido('Esta fase no está asignada a ti');\r
            $origen = $f['estado'];\r
            if ($origen === $destino) throw NegocioException::invalido('MISMO_ESTADO', 'La fase ya está en ese estado');\r
            if ($origen === 'PENDIENTE') throw NegocioException::invalido('FASE_SIN_RESPONSABLE', 'Primero hay que asignar la fase (responsable, inicio y fin)');\r
            $permitidas = ['ASIGNADO>EN_DESARROLLO' => false, 'EN_DESARROLLO>ASIGNADO' => false, 'EN_DESARROLLO>FINALIZADO' => false, 'FINALIZADO>EN_DESARROLLO' => true];\r
            $clave = "$origen>$destino";\r
            if (!array_key_exists($clave, $permitidas)) throw NegocioException::invalido('TRANSICION_NO_PERMITIDA', 'Esa transición de fase no está permitida');\r
            if ($permitidas[$clave] && !$gestor) throw NegocioException::prohibido('Solo el coordinador reabre una fase finalizada');\r
            Db::ejecutar('UPDATE rq_fases SET estado = ?, terminado_en = ' . ($destino === 'FINALIZADO' ? 'NOW(6)' : 'NULL') . ' WHERE id = ?', [$destino, $f['id']]);\r
            $codigo = $rq['codigo'] . '-F' . (int) $f['numero'];\r
            Notificador::cambio($rq, 'FASE_ESTADO', $u['nombre'] . " movió $codigo a " . self::nombre($destino), $u, false);\r
            if ($destino === 'FINALIZADO' && (int) Db::valor("SELECT COUNT(*) FROM rq_fases WHERE rq_id = ? AND estado <> 'FINALIZADO'", [$rq['id']]) === 0) {\r
                $destinatarios = array_merge(self::gestores(), array_map('intval', array_column(Db::todas('SELECT usuario_id FROM rq_responsables WHERE rq_id = ?', [$rq['id']]), 'usuario_id')));\r
                Notificador::avisar($rq, 'FASES_COMPLETAS', 'Todas las fases de ' . $rq['codigo'] . ' están finalizadas: falta entregarlo a Calidad y confirmarlo', $u, $destinatarios);\r
            }\r
        });\r
        Http::json(self::dto(self::cargar($rqId, (int) $p['faseId'])));\r
    }\r
\r
    /** DELETE /api/rqs/{rqId}/fases/{faseId}: el coordinador siempre; quien la propuso o atiende el RQ, mientras siga sin asignar. */\r
    public static function eliminar($p, $u)\r
    {\r
        $rqId = (int) $p['rqId'];\r
        $rq = Rqs::cargar($rqId);\r
        $f = self::cargar($rqId, (int) $p['faseId']);\r
        $puede = Permisos::gestor($u) || ($f['estado'] === 'PENDIENTE' && ((int) $f['creado_por'] === (int) $u['id'] || Permisos::puedeAtender($rq, $u)));\r
        if (!$puede) throw NegocioException::prohibido('Solo el coordinador elimina una fase ya asignada');\r
        Db::transaccion(function () use ($rq, $f, $u) {\r
            Db::ejecutar('DELETE FROM rq_fases WHERE id = ?', [$f['id']]);\r
            Notificador::cambio($rq, 'FASE_ESTADO', $u['nombre'] . ' eliminó la fase ' . $rq['codigo'] . '-F' . (int) $f['numero'] . ' «' . $f['titulo'] . '»', $u, false);\r
        });\r
        Http::sinContenido();\r
    }\r
\r
    // ----------------------------------------------------------------- auxiliares\r
\r
    public static function nombre($estado)\r
    {\r
        return ['PENDIENTE' => 'Pendiente', 'ASIGNADO' => 'Asignado', 'EN_DESARROLLO' => 'En desarrollo', 'FINALIZADO' => 'Finalizado'][$estado] ?? $estado;\r
    }\r
\r
    private static function herramienta($id)\r
    {\r
        if ($id === null || $id === '' || $id === 0) return null;\r
        if (!is_int($id) && !(is_string($id) && ctype_digit($id))) throw NegocioException::validacion(['herramientaId' => 'valor no válido']);\r
        if (!Db::una('SELECT 1 FROM herramientas WHERE id = ?', [(int) $id])) throw NegocioException::invalido('HERRAMIENTA_INVALIDA', 'La herramienta no existe');\r
        return (int) $id;\r
    }\r
\r
    private static function validarAsignacion($responsableId, $inicio, $fin)\r
    {\r
        if ($inicio === null || $fin === null) throw NegocioException::invalido('FECHAS_REQUERIDAS', 'Para asignar una fase hay que indicar la fecha de inicio y la de fin');\r
        if ($fin < $inicio) throw NegocioException::invalido('FECHAS_INVALIDAS', 'La fecha fin no puede ser anterior a la fecha de inicio');\r
        $e = Db::una('SELECT activo FROM usuarios WHERE id = ?', [$responsableId]);\r
        if (!$e) throw NegocioException::invalido('RESPONSABLE_INVALIDO', 'El responsable no existe');\r
        if (!Util::bool($e['activo'])) throw NegocioException::invalido('RESPONSABLE_INACTIVO', 'No se puede asignar un usuario desactivado');\r
    }\r
\r
    private static function avisarAsignacion(array $rq, $codigo, $titulo, $responsableId, $inicio, $fin, array $actor)\r
    {\r
        Notificador::avisar($rq, 'FASE_ASIGNADA', $actor['nombre'] . " te asignó la fase $codigo «$titulo» (" . Util::fechaCorta($inicio) . ' al ' . Util::fechaCorta($fin) . ')', $actor, [$responsableId]);\r
    }\r
}\r
`,Flujo_default=`<?php\r
\r
/** Máquina de estados leída de las tablas estados y transiciones_permitidas. */\r
class Flujo\r
{\r
    public static function dtoEstado(array $e, $prefijo = '')\r
    {\r
        return [\r
            'id' => (int) $e[$prefijo . 'id'],\r
            'codigo' => $e[$prefijo . 'codigo'],\r
            'nombre' => $e[$prefijo . 'nombre'],\r
            'orden' => (int) $e[$prefijo . 'orden'],\r
            'color' => $e[$prefijo . 'color'],\r
            'esInicial' => Util::bool($e[$prefijo . 'es_inicial']),\r
            'esFinal' => Util::bool($e[$prefijo . 'es_final']),\r
        ];\r
    }\r
\r
    public static function estados()\r
    {\r
        return array_map([self::class, 'dtoEstado'], Db::todas('SELECT * FROM estados ORDER BY orden ASC'));\r
    }\r
\r
    public static function flujo()\r
    {\r
        $roles = [];\r
        $pares = [];\r
        foreach (Db::todas(\r
            'SELECT t.estado_origen_id AS o, t.estado_destino_id AS d, r.codigo FROM transiciones_permitidas t JOIN roles r ON r.id = t.rol_id ORDER BY t.id'\r
        ) as $t) {\r
            $k = $t['o'] . '>' . $t['d'];\r
            $roles[$k][] = $t['codigo'];\r
            $pares[$k] = [(int) $t['o'], (int) $t['d']];\r
        }\r
        $transiciones = [];\r
        foreach ($pares as $k => $par) {\r
            $r = array_values(array_unique($roles[$k]));\r
            sort($r);\r
            $transiciones[] = ['origenId' => $par[0], 'destinoId' => $par[1], 'roles' => $r];\r
        }\r
        return ['estados' => self::estados(), 'transiciones' => $transiciones];\r
    }\r
\r
    public static function endpoint($p, $u)\r
    {\r
        Http::json(self::flujo());\r
    }\r
\r
    public static function estadoInicial()\r
    {\r
        $e = Db::una('SELECT * FROM estados WHERE es_inicial = 1 ORDER BY id LIMIT 1');\r
        if (!$e) throw new RuntimeException('No hay un estado marcado como inicial');\r
        return $e;\r
    }\r
\r
    /** Estado por su código (PENDIENTE, ASIGNADO, EN_DESARROLLO, CALIDAD, TERMINADO) o null si no existe (p. ej. falta la migración V10). */\r
    public static function porCodigo($codigo)\r
    {\r
        return Db::una('SELECT * FROM estados WHERE codigo = ?', [$codigo]);\r
    }\r
\r
    public static function estado($id)\r
    {\r
        $e = Db::una('SELECT * FROM estados WHERE id = ?', [$id]);\r
        if (!$e) throw NegocioException::noEncontrado('Estado', $id);\r
        return $e;\r
    }\r
\r
    /** Lanza el error de negocio si el cambio origen→destino no existe o ningún rol del usuario puede ejecutarlo. */\r
    public static function validarTransicion(array $origen, array $destino, array $rolesUsuario)\r
    {\r
        if ((int) $origen['id'] === (int) $destino['id']) {\r
            throw NegocioException::invalido('MISMO_ESTADO', 'El requerimiento ya está en el estado ' . $origen['nombre']);\r
        }\r
        $permitido = false;\r
        if ($rolesUsuario) {\r
            $permitido = Db::una(\r
                'SELECT 1 FROM transiciones_permitidas t JOIN roles r ON r.id = t.rol_id WHERE t.estado_origen_id = ? AND t.estado_destino_id = ? AND r.codigo IN (' . Db::marcas($rolesUsuario) . ') LIMIT 1',\r
                array_merge([$origen['id'], $destino['id']], array_values($rolesUsuario))\r
            ) !== null;\r
        }\r
        if (!$permitido) {\r
            throw NegocioException::invalido('TRANSICION_NO_PERMITIDA',\r
                'No se puede pasar de ' . $origen['nombre'] . ' a ' . $destino['nombre'] . ' con tu rol');\r
        }\r
    }\r
}\r
`,Fotos_default=`<?php\r
\r
/**\r
 * Foto de perfil de cada persona. Cada quien cambia la suya; se ve en todas partes donde aparece la persona (tabla, Kanban, indicadores,\r
 * quién está conectado, comentarios…). La imagen se guarda en el almacenamiento configurado (STORAGE_TIPO: disco del servidor o Azure Blob;\r
 * ver php/README.md) y aquí solo se guarda su dirección. El navegador la reduce antes de enviarla (unos 20-40 KB).\r
 * La tabla se crea sola la primera vez (como \`presencia\`): no hace falta ninguna migración.\r
 */\r
class Fotos\r
{\r
    const MAX_BYTES = 2 * 1024 * 1024;\r
\r
    private static function crearTabla()\r
    {\r
        Db::ejecutar('CREATE TABLE IF NOT EXISTS usuario_fotos (\r
            usuario_id BIGINT NOT NULL PRIMARY KEY,\r
            url VARCHAR(200) NOT NULL,\r
            actualizado_en DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),\r
            CONSTRAINT fk_foto_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE\r
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');\r
    }\r
\r
    /** Ejecuta $fn; si la tabla no existe todavía, la crea y reintenta una vez. */\r
    private static function conTabla(callable $fn)\r
    {\r
        try {\r
            return $fn();\r
        } catch (PDOException $e) {\r
            if ((int) ($e->errorInfo[1] ?? 0) !== 1146) throw $e;\r
            self::crearTabla();\r
            return $fn();\r
        }\r
    }\r
\r
    /** GET /api/usuarios/fotos → { "fotos": { "<usuarioId>": "/api/imagenes/<clave>", … } } solo de quienes tienen foto. */\r
    public static function mapa($p, $u)\r
    {\r
        $filas = self::conTabla(function () {\r
            return Db::todas('SELECT f.usuario_id, f.url FROM usuario_fotos f JOIN usuarios u ON u.id = f.usuario_id WHERE u.activo = 1');\r
        });\r
        $fotos = [];\r
        foreach ($filas as $f) $fotos[(string) (int) $f['usuario_id']] = $f['url'];\r
        Http::json(['fotos' => (object) $fotos]);\r
    }\r
\r
    /** POST /api/usuarios/yo/foto (multipart, campo «archivo»): cambia MI foto; la anterior se borra del almacenamiento. */\r
    public static function cambiar($p, $u)\r
    {\r
        $nueva = Adjuntos::guardarImagenPropia($u, self::MAX_BYTES);\r
        $url = '/api/imagenes/' . $nueva['clave_almacenamiento'];\r
        $anterior = self::conTabla(function () use ($u, $url) {\r
            $a = Db::valor('SELECT url FROM usuario_fotos WHERE usuario_id = ?', [$u['id']]);\r
            Db::ejecutar('INSERT INTO usuario_fotos (usuario_id, url) VALUES (?, ?) ON DUPLICATE KEY UPDATE url = VALUES(url), actualizado_en = CURRENT_TIMESTAMP(6)', [$u['id'], $url]);\r
            return $a;\r
        });\r
        if ($anterior) Adjuntos::borrarImagenPorUrl($anterior);\r
        Http::json(['url' => $url], 201);\r
    }\r
\r
    /** DELETE /api/usuarios/yo/foto: vuelve a las iniciales. */\r
    public static function quitar($p, $u)\r
    {\r
        $anterior = self::conTabla(function () use ($u) {\r
            $a = Db::valor('SELECT url FROM usuario_fotos WHERE usuario_id = ?', [$u['id']]);\r
            Db::ejecutar('DELETE FROM usuario_fotos WHERE usuario_id = ?', [$u['id']]);\r
            return $a;\r
        });\r
        if ($anterior) Adjuntos::borrarImagenPorUrl($anterior);\r
        Http::sinContenido();\r
    }\r
}\r
`,Http_default=`<?php\r
\r
/** Petición y respuesta HTTP. */\r
class Http\r
{\r
    private static $cuerpo = false;\r
\r
    public static function metodo()\r
    {\r
        return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');\r
    }\r
\r
    /** Ruta de la API a partir de "/api" (el sitio puede vivir en una subcarpeta, p. ej. /mintakarq/api/...). */\r
    public static function ruta()\r
    {\r
        // Hosting sin reescritura de URL: el frontend llama a api/index.php?_r=/api/rqs/3&… y la ruta viaja en "_r".\r
        $r = self::consulta('_r');\r
        if ($r !== null && strpos($r, '/api/') === 0) {\r
            return rtrim($r, '/') === '' ? '/' : rtrim($r, '/');\r
        }\r
        $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';\r
        $uri = rawurldecode($uri);\r
        $pos = strpos($uri, '/api/');\r
        if ($pos === false) {\r
            $pos = (substr($uri, -4) === '/api') ? strlen($uri) - 4 : false;\r
        }\r
        $ruta = $pos === false ? $uri : substr($uri, $pos);\r
        return rtrim($ruta, '/') === '' ? '/' : rtrim($ruta, '/');\r
    }\r
\r
    /** Todos los valores de un parámetro de la URL (admite repetidos: ?clienteId=1&clienteId=2). */\r
    public static function consultaTodos($nombre)\r
    {\r
        $valores = [];\r
        $qs = $_SERVER['QUERY_STRING'] ?? '';\r
        if ($qs === '') return $valores;\r
        foreach (explode('&', $qs) as $par) {\r
            if ($par === '') continue;\r
            $kv = explode('=', $par, 2);\r
            if (urldecode($kv[0]) === $nombre) $valores[] = urldecode($kv[1] ?? '');\r
        }\r
        return $valores;\r
    }\r
\r
    public static function consulta($nombre, $defecto = null)\r
    {\r
        $v = self::consultaTodos($nombre);\r
        return $v ? end($v) : $defecto;\r
    }\r
\r
    public static function consultaEnteros($nombre)\r
    {\r
        $res = [];\r
        foreach (self::consultaTodos($nombre) as $v) {\r
            foreach (explode(',', $v) as $x) {\r
                if (trim($x) !== '' && is_numeric($x)) $res[] = (int) $x;\r
            }\r
        }\r
        return $res;\r
    }\r
\r
    public static function consultaBool($nombre, $defecto)\r
    {\r
        $v = self::consulta($nombre);\r
        if ($v === null) return $defecto;\r
        return strtolower($v) === 'true';\r
    }\r
\r
    /** Cuerpo JSON como objeto (stdClass): así un {} del editor no se convierte en [] al volver a codificarlo. */\r
    public static function cuerpo()\r
    {\r
        if (self::$cuerpo === false) {\r
            $crudo = file_get_contents('php://input');\r
            $datos = $crudo === '' || $crudo === false ? null : json_decode($crudo);\r
            if ($crudo !== '' && $crudo !== false && json_last_error() !== JSON_ERROR_NONE) {\r
                throw new NegocioException(400, 'JSON_INVALIDO', 'El cuerpo de la petición no es JSON válido');\r
            }\r
            self::$cuerpo = is_object($datos) ? $datos : new stdClass();\r
        }\r
        return self::$cuerpo;\r
    }\r
\r
    /**\r
     * IP del cliente. Detrás del proxy de Azure, REMOTE_ADDR es la del proxy (la misma para todos): se usa la última entrada de\r
     * X-Forwarded-For, que es la que añadió el proxy de confianza (las anteriores las puede escribir el propio cliente).\r
     */\r
    public static function ipCliente()\r
    {\r
        $xff = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '';\r
        if ($xff !== '') {\r
            $partes = array_map('trim', explode(',', $xff));\r
            $ip = preg_replace('/:\\d+$/', '', end($partes)); // Azure añade el puerto: 1.2.3.4:5678\r
            if (filter_var(trim($ip, '[]'), FILTER_VALIDATE_IP)) return trim($ip, '[]');\r
        }\r
        return $_SERVER['REMOTE_ADDR'] ?? '?';\r
    }\r
\r
    public static function cabecera($nombre)\r
    {\r
        $clave = 'HTTP_' . strtoupper(str_replace('-', '_', $nombre));\r
        if (isset($_SERVER[$clave])) return $_SERVER[$clave];\r
        if (strtolower($nombre) === 'authorization') {\r
            // Algunos servidores web consumen "Authorization" antes de PHP: el frontend envía también X-Authorization.\r
            if (isset($_SERVER['HTTP_X_AUTHORIZATION'])) return $_SERVER['HTTP_X_AUTHORIZATION'];\r
            if (isset($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) return $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];\r
            if (function_exists('getallheaders')) {\r
                foreach (getallheaders() as $k => $v) if (strtolower($k) === 'authorization') return $v;\r
            }\r
        }\r
        return null;\r
    }\r
\r
    public static function json($datos, $status = 200)\r
    {\r
        http_response_code($status);\r
        header('Content-Type: application/json;charset=UTF-8');\r
        header('Cache-Control: no-cache, no-store, must-revalidate');\r
        header('X-Content-Type-Options: nosniff');\r
        echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION | JSON_INVALID_UTF8_SUBSTITUTE);\r
        exit;\r
    }\r
\r
    public static function sinContenido($status = 204)\r
    {\r
        http_response_code($status);\r
        exit;\r
    }\r
\r
    public static function error($status, $codigo, $mensaje, $campos = null)\r
    {\r
        self::json(['codigo' => $codigo, 'mensaje' => $mensaje, 'campos' => $campos], $status);\r
    }\r
}\r
`,ImportacionApi_default=`<?php\r
\r
/**\r
 * POST /api/importaciones/smartsheet (solo administrador): sube el Excel (.xlsx) o el CSV exportado de Smartsheet y sincroniza los RQs. El nombre del archivo no importa.\r
 * Campos (multipart): «archivo» (el .xlsx o el CSV), «aplicar» ('1' guarda; cualquier otro valor es un ENSAYO que no cambia nada), «cancelados» ('papelera'|'omitir').\r
 * Siempre actualiza lo que ya existe y crea lo nuevo (nunca borra RQs). La lógica está en ImportadorSmartsheet.\r
 */\r
class ImportacionApi\r
{\r
    const MAX_BYTES = 5 * 1024 * 1024;\r
\r
    public static function smartsheet($p, $u)\r
    {\r
        if (function_exists('set_time_limit')) @set_time_limit(300); // 190 RQs tardan unos segundos; se deja margen por si la base va lenta\r
        $f = $_FILES['archivo'] ?? null;\r
        if (!$f || ($f['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) throw NegocioException::validacion(['archivo' => 'sube el archivo exportado de Smartsheet (.xlsx o .csv)']);\r
        if ((int) $f['size'] <= 0) throw NegocioException::invalido('ARCHIVO_VACIO', 'El archivo está vacío');\r
        if ((int) $f['size'] > self::MAX_BYTES) throw NegocioException::invalido('ARCHIVO_GRANDE', 'El archivo supera 5 MB: ¿es el CSV de la hoja?');\r
        $ext = strtolower(pathinfo((string) $f['name'], PATHINFO_EXTENSION));\r
        if (!in_array($ext, ['xlsx', 'csv', 'txt'], true)) throw NegocioException::invalido('EXTENSION_NO_PERMITIDA', 'Sube el Excel (.xlsx) que exporta Smartsheet, o un CSV. El nombre del archivo da igual.');\r
        $cancelados = ($_POST['cancelados'] ?? 'papelera') === 'omitir' ? 'omitir' : 'papelera';\r
        $aplicar = ($_POST['aplicar'] ?? '0') === '1';\r
\r
        try {\r
            $informe = ImportadorSmartsheet::ejecutar((string) file_get_contents($f['tmp_name']), [\r
                'aplicar' => $aplicar, 'actualizar' => true, 'reemplazar' => false, 'cancelados' => $cancelados,\r
                'creador' => ['id' => (int) $u['id'], 'correo' => $u['correo'], 'nombre' => $u['nombre']],\r
            ]);\r
        } catch (RuntimeException $e) { // problemas del archivo o de la base de datos que se pueden explicar: no queda nada guardado\r
            throw NegocioException::invalido('IMPORTACION_INVALIDA', $e->getMessage());\r
        }\r
        Http::json($informe);\r
    }\r
}\r
`,ImportadorSmartsheet_default=`<?php\r
\r
/**\r
 * Importa a MintakaRQ los requerimientos exportados de Smartsheet: el Excel (.xlsx) tal como lo baja Smartsheet, o un CSV (con «;» o «,»).\r
 * Lo usan la pantalla de Administración (solo administrador) y el script de línea de comandos php/herramientas/importar-smartsheet.php.\r
 *\r
 * Todo ocurre dentro de una transacción: con \`aplicar\` = false es un ENSAYO (se hace todo, se arma el informe y se deshace).\r
 *\r
 * Con \`actualizar\` los RQs que ya existen (mismo código) se ACTUALIZAN con lo que diga la hoja (estado, fechas, responsables, cliente,\r
 * herramientas, papelera, cierre) conservando todo lo demás (especificación, checklist, comentarios, fases, soportes); los que no existen se\r
 * crean. Cada cambio de estado queda en el historial. Sin \`actualizar\`, un código ya existente es un error (y \`reemplazar\`, solo para datos\r
 * de prueba, los borra antes de crearlos de cero).\r
 *\r
 * Qué hace con cada fila:\r
 *  - Código: se conserva (RQEC0000123) y el contador de la plataforma se adelanta al más alto.\r
 *  - Título: la primera línea de la descripción (recortada); la descripción completa, «Solicitado por», correo, dirección, entrega,\r
 *    duración y avance van a la especificación del RQ.\r
 *  - Cliente y herramientas: se unifican mayúsculas/minúsculas y se crean en el catálogo los clientes que falten.\r
 *  - Asignado a: por nombre o correo; quienes no existen en la plataforma se crean DESACTIVADOS (sin acceso, solo para el historial).\r
 *  - Estado: Terminado→Terminado, Calidad→En Calidad, Proceso→En desarrollo, Pausa→En desarrollo (con nota), Pendiente→Asignado si ya tiene\r
 *    responsable y fechas (si no, Pendiente), Cancelado→papelera (restaurable) o se omite. Un Calidad/Proceso/Pausa sin responsable o sin\r
 *    fechas entra Pendiente con una nota. Un Terminado sin responsable ni fechas es un «cierre administrativo»: no se inventa fecha de entrega.\r
 *  - Fecha y hora de registro → fecha de creación (hora de Ecuador pasada a UTC). Entrega → fecha real de cierre de los Terminados.\r
 *  - Comentarios → un comentario del RQ (se omite el texto automático «Cargado desde antigua hoja de SmartSheet…»).\r
 */\r
class ImportadorSmartsheet\r
{\r
    // ------------------------------------------------------------------ utilidades\r
    private static function sinAcentos($s)\r
    {\r
        return strtr(mb_strtolower($s), ['á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n']);\r
    }\r
\r
    private static function norm($s) { return trim(preg_replace('/\\s+/u', ' ', self::sinAcentos($s))); }\r
\r
    /** Para comparar nombres de usuario sin importar espacios ni signos: «pedro salazar» = «pedrosalazar». */\r
    private static function compacto($s) { return preg_replace('/[^a-z0-9]/', '', self::norm($s)); }\r
\r
    private static function limpio($s) { return trim(preg_replace('/[ \\t]+/u', ' ', str_replace("\\r", '', (string) $s))); }\r
\r
    /** «11/12/25 8:30 AM» o «11/05/25» (mes/día/año) → [año, mes, día, hora, minuto] o null. */\r
    private static function partesFecha($s)\r
    {\r
        $s = trim((string) $s);\r
        if (!preg_match('#^(\\d{1,2})/(\\d{1,2})/(\\d{2,4})(?:\\s+(\\d{1,2}):(\\d{2})\\s*(AM|PM)?)?$#i', $s, $m)) return null;\r
        $anio = (int) $m[3]; if ($anio < 100) $anio += 2000;\r
        $h = isset($m[4]) && $m[4] !== '' ? (int) $m[4] : 12;\r
        $mi = isset($m[5]) && $m[5] !== '' ? (int) $m[5] : 0;\r
        if (!empty($m[6])) { $ap = strtoupper($m[6]); if ($ap === 'PM' && $h < 12) $h += 12; if ($ap === 'AM' && $h === 12) $h = 0; }\r
        if (!checkdate((int) $m[1], (int) $m[2], $anio)) return null;\r
        return [$anio, (int) $m[1], (int) $m[2], $h, $mi];\r
    }\r
\r
    private static function fechaSolo($s) { $p = self::partesFecha($s); return $p ? sprintf('%04d-%02d-%02d', $p[0], $p[1], $p[2]) : null; }\r
\r
    /** Hora local de Ecuador (UTC-5, sin horario de verano) → «Y-m-d H:i:s» en UTC. */\r
    private static function utcDesdeEcuador($s)\r
    {\r
        $p = self::partesFecha($s);\r
        return $p ? gmdate('Y-m-d H:i:s', gmmktime($p[3], $p[4], 0, $p[1], $p[2], $p[0]) + 5 * 3600) : null;\r
    }\r
\r
    /** Qué columna del CSV es cada dato: se buscan por el NOMBRE de la cabecera (así da igual el orden o que falten columnas extra); si no, por posición. */\r
    private static function columnas(array $cabecera)\r
    {\r
        $patrones = [\r
            'codigo' => '/codigo.*requerimiento|^codigo$/', 'registro' => '/fecha.*registro/', 'solicitante' => '/^solicitado/', 'email' => '/^(email|correo)/',\r
            'direccion' => '/^direccion/', 'cliente' => '/^cliente/', 'descripcion' => '/^descripcion/', 'herramientas' => '/^herramienta/', 'inicio' => '/^fecha inicio/',\r
            'fin' => '/^fecha fin/', 'duracion' => '/^duracion/', 'avance' => '/^avance/', 'entrega' => '/^entrega/', 'asignado' => '/^asignado/', 'estado' => '/^estado$/', 'comentarios' => '/^comentario/',\r
        ];\r
        $posicion = ['codigo' => 1, 'registro' => 2, 'solicitante' => 3, 'email' => 4, 'direccion' => 5, 'cliente' => 6, 'descripcion' => 7, 'herramientas' => 8, 'inicio' => 9,\r
            'fin' => 10, 'duracion' => 11, 'avance' => 12, 'entrega' => 13, 'asignado' => 14, 'estado' => 15, 'comentarios' => 16];\r
        $idx = [];\r
        foreach ($patrones as $campo => $re) {\r
            foreach ($cabecera as $n => $nombre) {\r
                if (preg_match($re, self::norm((string) $nombre))) { $idx[$campo] = $n; break; }\r
            }\r
        }\r
        // sin cabeceras reconocibles (o faltan las imprescindibles) se usa el orden habitual de la hoja\r
        if (!isset($idx['codigo']) || !isset($idx['estado'])) return $posicion;\r
        return $idx + array_fill_keys(array_keys($posicion), -1); // lo que no esté en la cabecera queda vacío\r
    }\r
\r
    // ------------------------------------------------------------------ lectura de Excel (.xlsx) sin librerías\r
    // Un .xlsx es un ZIP con XML dentro. Se lee con funciones básicas de PHP (zlib + SimpleXML), sin ZipArchive ni Composer.\r
\r
    /** Índice de un ZIP: nombre => [método, tamaño comprimido, tamaño real, posición de la cabecera local]. */\r
    private static function zipIndice($b)\r
    {\r
        $pos = strrpos($b, "PK\\x05\\x06");\r
        if ($pos === false || strlen($b) < $pos + 22) throw new RuntimeException('El archivo no es un Excel (.xlsx) válido.');\r
        $total = unpack('v', substr($b, $pos + 10, 2))[1];\r
        $p = unpack('V', substr($b, $pos + 16, 4))[1];\r
        $idx = [];\r
        for ($k = 0; $k < $total; $k++) {\r
            if (substr($b, $p, 4) !== "PK\\x01\\x02") break;\r
            $metodo = unpack('v', substr($b, $p + 10, 2))[1];\r
            $comp = unpack('V', substr($b, $p + 20, 4))[1];\r
            $tam = unpack('V', substr($b, $p + 24, 4))[1];\r
            $nl = unpack('v', substr($b, $p + 28, 2))[1];\r
            $el = unpack('v', substr($b, $p + 30, 2))[1];\r
            $cl = unpack('v', substr($b, $p + 32, 2))[1];\r
            $lo = unpack('V', substr($b, $p + 42, 4))[1];\r
            $idx[substr($b, $p + 46, $nl)] = [$metodo, $comp, $tam, $lo];\r
            $p += 46 + $nl + $el + $cl;\r
        }\r
        return $idx;\r
    }\r
\r
    private static function zipContenido($b, array $idx, $nombre)\r
    {\r
        if (!isset($idx[$nombre])) return null;\r
        [$metodo, $comp, $tam, $lo] = $idx[$nombre];\r
        if ($tam > 60 * 1024 * 1024) throw new RuntimeException('El Excel es demasiado grande.');\r
        $nl = unpack('v', substr($b, $lo + 26, 2))[1];\r
        $el = unpack('v', substr($b, $lo + 28, 2))[1];\r
        $datos = substr($b, $lo + 30 + $nl + $el, $comp);\r
        if ($metodo === 0) return $datos;\r
        if ($metodo === 8 && function_exists('gzinflate')) { $r = @gzinflate($datos, 60 * 1024 * 1024); if ($r !== false) return $r; }\r
        throw new RuntimeException('No se pudo descomprimir el Excel (formato no admitido).');\r
    }\r
\r
    private static function xml($texto)\r
    {\r
        if (!function_exists('simplexml_load_string')) throw new RuntimeException('Este servidor no puede leer Excel (falta SimpleXML): guarda el archivo como CSV.');\r
        $x = @simplexml_load_string($texto, 'SimpleXMLElement', LIBXML_NONET | LIBXML_NOCDATA);\r
        if ($x === false) throw new RuntimeException('El Excel está dañado o no es un .xlsx.');\r
        return $x;\r
    }\r
\r
    /** ¿Este formato numérico de Excel es de fecha u hora? */\r
    private static function formatoFecha($id, $codigo)\r
    {\r
        if (($id >= 14 && $id <= 22) || ($id >= 27 && $id <= 36) || ($id >= 45 && $id <= 47) || ($id >= 50 && $id <= 58)) return true;\r
        if ($codigo === null) return false;\r
        $c = preg_replace('/"[^"]*"|\\[[^\\]]*\\]|\\\\\\\\.|_.|\\*./', '', $codigo);\r
        return (bool) preg_match('/[ymdhs]/i', $c);\r
    }\r
\r
    /** Número de Excel (días desde 1900) → texto «m/d/Y» o «m/d/Y h:mm AM/PM», el mismo formato que trae el CSV de Smartsheet. */\r
    private static function fechaDeExcel($valor)\r
    {\r
        $dias = floor($valor);\r
        $seg = (int) round(($valor - $dias) * 86400);\r
        $ts = (int) (($dias - 25569) * 86400) + $seg;\r
        return $seg > 0 ? gmdate('n/j/Y g:i A', $ts) : gmdate('n/j/Y', $ts);\r
    }\r
\r
    private static function textoRico($si)\r
    {\r
        if (isset($si->t)) return (string) $si->t;\r
        $t = '';\r
        foreach ($si->r as $r) $t .= (string) $r->t;\r
        return $t;\r
    }\r
\r
    /** Primera hoja de un .xlsx → matriz de textos (filas × columnas). */\r
    public static function matrizXlsx($bytes)\r
    {\r
        $idx = self::zipIndice($bytes);\r
        $compartidas = [];\r
        if (($ss = self::zipContenido($bytes, $idx, 'xl/sharedStrings.xml')) !== null) {\r
            foreach (self::xml($ss)->si as $si) $compartidas[] = self::textoRico($si);\r
        }\r
        // qué formatos de celda son fechas\r
        $esFecha = [];\r
        if (($st = self::zipContenido($bytes, $idx, 'xl/styles.xml')) !== null) {\r
            $sx = self::xml($st);\r
            $codigos = [];\r
            if (isset($sx->numFmts)) foreach ($sx->numFmts->numFmt as $nf) $codigos[(int) $nf['numFmtId']] = (string) $nf['formatCode'];\r
            $n = 0;\r
            if (isset($sx->cellXfs)) foreach ($sx->cellXfs->xf as $xf) { $id = (int) $xf['numFmtId']; $esFecha[$n++] = self::formatoFecha($id, $codigos[$id] ?? null); }\r
        }\r
        // ruta de la primera hoja (según el libro; si no, la habitual)\r
        $hoja = 'xl/worksheets/sheet1.xml';\r
        if (($wb = self::zipContenido($bytes, $idx, 'xl/workbook.xml')) !== null && ($rels = self::zipContenido($bytes, $idx, 'xl/_rels/workbook.xml.rels')) !== null) {\r
            $w = self::xml($wb);\r
            $rid = '';\r
            if (isset($w->sheets->sheet[0])) $rid = (string) $w->sheets->sheet[0]->attributes('http://schemas.openxmlformats.org/officeDocument/2006/relationships')['id'];\r
            foreach (self::xml($rels)->Relationship as $r) if ($rid !== '' && (string) $r['Id'] === $rid) { $t = (string) $r['Target']; $hoja = ltrim(strpos($t, '/') === 0 ? $t : 'xl/' . $t, '/'); }\r
        }\r
        $cuerpo = self::zipContenido($bytes, $idx, $hoja);\r
        if ($cuerpo === null) throw new RuntimeException('No encontré la hoja de datos dentro del Excel.');\r
        $x = self::xml($cuerpo);\r
        $matriz = []; $ancho = 0; $nFila = 0;\r
        foreach ($x->sheetData->row as $fila) {\r
            $r = isset($fila['r']) ? (int) $fila['r'] - 1 : $nFila;\r
            $cel = [];\r
            $col = 0;\r
            foreach ($fila->c as $c) {\r
                if (isset($c['r']) && preg_match('/^([A-Z]+)/', (string) $c['r'], $m)) { $col = 0; foreach (str_split($m[1]) as $ch) $col = $col * 26 + (ord($ch) - 64); $col--; }\r
                $tipo = (string) $c['t']; $v = (string) $c->v;\r
                if ($tipo === 's') $txt = $compartidas[(int) $v] ?? '';\r
                elseif ($tipo === 'inlineStr') $txt = isset($c->is) ? self::textoRico($c->is) : '';\r
                elseif ($tipo === 'b') $txt = $v === '1' ? 'TRUE' : 'FALSE';\r
                elseif ($tipo === 'e') $txt = '';\r
                elseif ($tipo === 'str' || $v === '' || !is_numeric($v)) $txt = $v;\r
                elseif (!empty($esFecha[(int) $c['s']])) $txt = self::fechaDeExcel((float) $v);\r
                else $txt = (string) (0 + $v);\r
                $cel[$col] = $txt;\r
                $ancho = max($ancho, $col + 1);\r
                $col++;\r
            }\r
            $matriz[$r] = $cel;\r
            $nFila = $r + 1;\r
        }\r
        $res = [];\r
        for ($i = 0; $i < $nFila; $i++) {\r
            $f = $matriz[$i] ?? [];\r
            $lineal = [];\r
            for ($k = 0; $k < $ancho; $k++) $lineal[] = $f[$k] ?? '';\r
            $res[] = $lineal;\r
        }\r
        return $res;\r
    }\r
\r
    /** CSV (Windows-1252 o UTF-8; separado por «;» o por «,») → matriz de textos. */\r
    private static function matrizCsv($crudo)\r
    {\r
        if (!mb_check_encoding($crudo, 'UTF-8')) $crudo = mb_convert_encoding($crudo, 'UTF-8', 'Windows-1252');\r
        $crudo = preg_replace('/^\\xEF\\xBB\\xBF/', '', $crudo);\r
        $primera = (string) strtok($crudo, "\\n");\r
        $sep = substr_count($primera, ';') >= substr_count($primera, ',') ? ';' : ','; // Excel en español separa con «;»; el CSV directo, con «,»\r
        $tmp = fopen('php://temp', 'r+'); fwrite($tmp, $crudo); rewind($tmp);\r
        $m = [];\r
        while (($c = fgetcsv($tmp, 0, $sep, '"', '')) !== false) $m[] = $c;\r
        fclose($tmp);\r
        return $m;\r
    }\r
\r
    /** Contenido de un archivo exportado de Smartsheet: Excel (.xlsx) o CSV → filas con los datos que importan. */\r
    public static function leer($crudo)\r
    {\r
        $matriz = strncmp($crudo, "PK\\x03\\x04", 4) === 0 ? self::matrizXlsx($crudo) : self::matrizCsv($crudo);\r
        // la cabecera es la primera fila (de las 15 primeras) que trae las columnas «Código requerimiento» y «Estado»; si no, la primera\r
        $h = 0;\r
        foreach (array_slice($matriz, 0, 15, true) as $n => $fila) {\r
            $nombres = array_map([self::class, 'norm'], array_map('strval', $fila));\r
            if (count(preg_grep('/codigo.*requerimiento/', $nombres)) && count(preg_grep('/^estado$/', $nombres))) { $h = $n; break; }\r
        }\r
        $cabecera = $matriz[$h] ?? [];\r
        $ix = self::columnas($cabecera);\r
        $v = function (array $c, $campo) use ($ix) { return (string) ($c[$ix[$campo]] ?? ''); };\r
        $filas = [];\r
        foreach (array_slice($matriz, $h + 1) as $c) {\r
            if (!preg_match('/^RQEC\\d{7}$/', trim($v($c, 'codigo')))) continue; // línea en blanco o sin código\r
            $filas[] = ['codigo' => trim($v($c, 'codigo')), 'registro' => trim($v($c, 'registro')), 'solicitante' => self::limpio($v($c, 'solicitante')), 'email' => trim($v($c, 'email')),\r
                'direccion' => self::limpio($v($c, 'direccion')), 'cliente' => self::limpio($v($c, 'cliente')), 'descripcion' => trim(str_replace("\\r", '', $v($c, 'descripcion'))),\r
                'herramientas' => $v($c, 'herramientas'), 'inicio' => trim($v($c, 'inicio')), 'fin' => trim($v($c, 'fin')), 'duracion' => trim($v($c, 'duracion')),\r
                'avance' => trim($v($c, 'avance')), 'entrega' => trim($v($c, 'entrega')), 'asignado' => $v($c, 'asignado'), 'estado' => self::limpio($v($c, 'estado')),\r
                'comentarios' => trim(str_replace("\\r", '', $v($c, 'comentarios')))];\r
        }\r
        return $filas;\r
    }\r
\r
    /**\r
     * @param string $texto  contenido del CSV\r
     * @param array  $opc    aplicar (bool), actualizar (bool), reemplazar (bool), cancelados ('papelera'|'omitir'), creador {id, correo, nombre}\r
     * @return array informe (ver las claves al final del método)\r
     * @throws RuntimeException con un mensaje legible si algo impide importar (no queda nada en la base)\r
     */\r
    public static function ejecutar($texto, array $opc)\r
    {\r
        $aplicar = !empty($opc['aplicar']);\r
        $actualizar = !empty($opc['actualizar']);\r
        $reemplazar = !empty($opc['reemplazar']);\r
        $cancelados = ($opc['cancelados'] ?? 'papelera') === 'omitir' ? 'omitir' : 'papelera';\r
        $creador = $opc['creador'] ?? null;\r
        if (!$creador || empty($creador['id'])) throw new RuntimeException('Falta el usuario que figura como creador de los RQs importados.');\r
\r
        $filas = self::leer($texto);\r
        if (!$filas) throw new RuntimeException('No encontré filas con código RQEC… en el archivo. Sube el Excel (.xlsx) o el CSV exportado de la hoja de Smartsheet, sin modificarlo.');\r
        $avisos = [];\r
        $codigos = array_column($filas, 'codigo');\r
        $repetidos = array_keys(array_filter(array_count_values($codigos), function ($n) { return $n > 1; }));\r
        if ($repetidos) $avisos[] = 'Hay códigos repetidos en el archivo (se usa la última fila de cada uno): ' . implode(', ', $repetidos);\r
\r
        $pdo = Db::pdo();\r
        Solicitud::asegurar(); // el CREATE TABLE confirma transacciones: va antes de abrir la del ensayo\r
        $pdo->beginTransaction();\r
        $borrados = [];\r
        try {\r
            // --- choques con RQs que ya existen\r
            $existentes = Db::todas('SELECT id, codigo, titulo FROM requerimientos WHERE codigo IN (' . Db::marcas($codigos) . ')', $codigos);\r
            $yaExiste = [];\r
            if ($actualizar) { foreach ($existentes as $x) $yaExiste[$x['codigo']] = (int) $x['id']; $existentes = []; }\r
            if ($existentes && !$reemplazar) {\r
                throw new RuntimeException('Ya existen ' . count($existentes) . ' RQs con códigos del archivo (' . implode(', ', array_slice(array_column($existentes, 'codigo'), 0, 8)) . (count($existentes) > 8 ? '…' : '') . '). '\r
                    . 'Para volver a importar una hoja ya cargada hay que actualizar en vez de crear.');\r
            }\r
            if ($existentes) {\r
                $ids = array_map('intval', array_column($existentes, 'id'));\r
                $hijas = Db::todas("SELECT TABLE_NAME AS t, COLUMN_NAME AS c FROM information_schema.KEY_COLUMN_USAGE\r
                    WHERE TABLE_SCHEMA = DATABASE() AND REFERENCED_TABLE_NAME = 'requerimientos' AND REFERENCED_COLUMN_NAME = 'id'");\r
                foreach ($hijas as $h) Db::ejecutar("DELETE FROM \`{$h['t']}\` WHERE \`{$h['c']}\` IN (" . Db::marcas($ids) . ')', $ids);\r
                Db::ejecutar('DELETE FROM requerimientos WHERE id IN (' . Db::marcas($ids) . ')', $ids);\r
                $borrados = array_column($existentes, 'codigo');\r
            }\r
\r
            // --- catálogo de estados y herramientas\r
            $estado = [];\r
            foreach (Db::todas('SELECT id, codigo FROM estados') as $e) $estado[$e['codigo']] = (int) $e['id'];\r
            foreach (['PENDIENTE', 'ASIGNADO', 'EN_DESARROLLO', 'CALIDAD', 'TERMINADO'] as $k) if (!isset($estado[$k])) throw new RuntimeException("Falta el estado $k: ejecuta antes las migraciones V10 a V12.");\r
            $herr = [];\r
            foreach (Db::todas('SELECT id, nombre FROM herramientas') as $h) $herr[self::norm($h['nombre'])] = (int) $h['id'];\r
\r
            // --- clientes: se unifican las variantes de mayúsculas/minúsculas y se reutilizan los que ya existen\r
            $variantes = [];\r
            foreach ($filas as $fl) if ($fl['cliente'] !== '') $variantes[self::norm($fl['cliente'])][$fl['cliente']] = ($variantes[self::norm($fl['cliente'])][$fl['cliente']] ?? 0) + 1;\r
            $clienteId = [];\r
            $clientesNuevos = [];\r
            $existentesCli = [];\r
            foreach (Db::todas('SELECT id, nombre FROM clientes') as $c) $existentesCli[self::norm($c['nombre'])] = $c;\r
            foreach ($variantes as $n => $vs) {\r
                if (isset($existentesCli[$n])) { $clienteId[$n] = (int) $existentesCli[$n]['id']; continue; }\r
                arsort($vs);\r
                $elegida = null;\r
                foreach (array_keys($vs) as $v) {\r
                    $esMayus = mb_strtoupper($v) === $v;\r
                    if (!$esMayus && preg_match('/\\p{Ll}\\p{Lu}/u', $v)) { $elegida = $v; break; } // mezcla con intención (PayJoy): se respeta\r
                }\r
                if ($elegida === null) $elegida = mb_convert_case(array_keys($vs)[0], MB_CASE_TITLE);\r
                $clienteId[$n] = Db::insertar('INSERT INTO clientes (nombre) VALUES (?)', [mb_substr($elegida, 0, 120)]);\r
                $clientesNuevos[] = $elegida . ' (' . implode(' / ', array_keys($vs)) . ')';\r
            }\r
\r
            // --- personas\r
            $alias = ['psalazar@empresa.com' => 'pedrosalazar', 'dramirez@empresa.com' => 'diegoramirez', 'lsanchez@empresa.com' => 'laurasanchez'];\r
            $porClave = [];\r
            foreach (Db::todas('SELECT id, correo, nombre FROM usuarios') as $u) {\r
                foreach ([$u['correo'], $u['nombre']] as $t) { $porClave[self::norm($t)] = (int) $u['id']; $porClave['~' . self::compacto($t)] = (int) $u['id']; } // «~» = comparación sin espacios\r
            }\r
            $mapa = []; $creados = [];\r
            $resolver = function ($token) use (&$porClave, &$mapa, &$creados, $alias) {\r
                $token = self::limpio($token);\r
                if ($token === '') return null;\r
                $k = self::norm($token);\r
                if (isset($mapa[$k])) return $mapa[$k];\r
                $id = $porClave[$k] ?? null;\r
                if ($id === null && isset($alias[$k])) $id = $porClave[self::norm($alias[$k])] ?? $porClave['~' . self::compacto($alias[$k])] ?? null;\r
                if ($id === null) $id = $porClave['~' . self::compacto(explode('@', $token)[0])] ?? null; // «Pedro  Salazar» = el usuario «pedro salazar»\r
                if ($id === null) { // ¿ya existe con el usuario que saldría de este texto (la parte antes de la @, o el nombre sin espacios)?\r
                    $esCorreo = strpos($token, '@') !== false;\r
                    $loginProbable = $esCorreo ? mb_strtolower(explode('@', $token)[0]) : preg_replace('/[^a-z0-9]/', '', $k);\r
                    $id = $porClave[self::norm($loginProbable)] ?? $porClave['~' . self::compacto($loginProbable)] ?? null;\r
                }\r
                if ($id === null) { // no existe: se crea DESACTIVADO (sirve para el historial, no puede entrar)\r
                    $login = $loginProbable;\r
                    $nombre = $esCorreo ? mb_convert_case(preg_replace('/[._-]+/', ' ', explode('@', $token)[0]), MB_CASE_TITLE) : mb_convert_case($token, MB_CASE_TITLE);\r
                    $id = Db::insertar('INSERT INTO usuarios (correo, nombre, activo) VALUES (?, ?, 0)', [$login, $nombre]);\r
                    Db::ejecutar("INSERT INTO usuario_roles (usuario_id, rol_id) SELECT ?, id FROM roles WHERE codigo = 'DESARROLLADOR'", [$id]);\r
                    $porClave[self::norm($login)] = $id; $porClave[self::norm($nombre)] = $id; $porClave['~' . self::compacto($login)] = $id; $porClave['~' . self::compacto($nombre)] = $id;\r
                    $creados[] = "$nombre (usuario: $login) ← «{$token}»";\r
                }\r
                return $mapa[$k] = $id;\r
            };\r
\r
            // «Solicitado por» = quien pidió el RQ = su creador. Se reconoce por correo o nombre; si no existe se crea DESACTIVADO (rol Analista).\r
            $solicitantesCreados = [];\r
            $resolverSolicitante = function ($nombre, $correo) use (&$porClave, &$solicitantesCreados, $alias) {\r
                $nombre = self::limpio($nombre); $correo = mb_strtolower(trim($correo));\r
                if ($nombre === '' && $correo === '') return null;\r
                $local = $correo !== '' ? explode('@', $correo)[0] : '';\r
                $claves = array_filter([$correo !== '' ? self::norm($correo) : '', $nombre !== '' ? self::norm($nombre) : '']);\r
                foreach ($claves as $k) if (isset($porClave[$k])) return $porClave[$k];\r
                foreach ($claves as $k) if (isset($alias[$k])) { $x = $porClave[self::norm($alias[$k])] ?? $porClave['~' . self::compacto($alias[$k])] ?? null; if ($x !== null) return $x; }\r
                foreach ([$local, $nombre] as $t) if ($t !== '' && isset($porClave['~' . self::compacto($t)])) return $porClave['~' . self::compacto($t)];\r
                $login = $local !== '' ? $local : preg_replace('/[^a-z0-9]/', '', self::norm($nombre));\r
                if ($login === '') return null;\r
                $mostrar = $nombre !== '' ? $nombre : mb_convert_case(preg_replace('/[._-]+/', ' ', $local), MB_CASE_TITLE);\r
                $id = Db::insertar('INSERT INTO usuarios (correo, nombre, activo) VALUES (?, ?, 0)', [$login, $mostrar]);\r
                Db::ejecutar("INSERT INTO usuario_roles (usuario_id, rol_id) SELECT ?, id FROM roles WHERE codigo = 'ANALISTA'", [$id]);\r
                foreach ([$login, $mostrar, $correo] as $t) if ($t !== '') { $porClave[self::norm($t)] = $id; $porClave['~' . self::compacto($t)] = $id; }\r
                $solicitantesCreados[] = $mostrar . ' (usuario: ' . $login . ($correo !== '' ? ', ' . $correo : '') . ')';\r
                return $id;\r
            };\r
\r
            // --- filas\r
            $actualizados = 0; $sinCambios = []; $detalleCambios = []; $cierresAdmin = []; $cambiosDetalle = []; $nuevosDetalle = [];\r
            // nombres legibles para el informe («Terminado», «Pedro Salazar»…), con caché; lo que se acaba de crear se consulta en el momento\r
            $cacheNombres = [];\r
            $nombreDe = function ($tabla, $id) use (&$cacheNombres) {\r
                if ($id === null || $id === '') return '—';\r
                if (!isset($cacheNombres[$tabla][(int) $id])) $cacheNombres[$tabla][(int) $id] = (string) Db::valor("SELECT nombre FROM $tabla WHERE id = ?", [(int) $id]);\r
                return $cacheNombres[$tabla][(int) $id] ?: '—';\r
            };\r
            $nombres = function ($tabla, array $ids) use ($nombreDe) { return $ids ? implode(', ', array_map(function ($i) use ($tabla, $nombreDe) { return $nombreDe($tabla, $i); }, $ids)) : '—'; };\r
            $diaEc = function ($f) { return $f ? date('d/m/Y', strtotime($f)) : '—'; };\r
            $cierreEc = function ($f) { return $f ? gmdate('d/m/Y H:i', strtotime(substr((string) $f, 0, 19) . ' UTC') - 5 * 3600) : '—'; };\r
            $porEstado = []; $maxNumero = 0; $importados = 0; $omitidos = 0; $papelera = 0; $comentarios = 0;\r
            $vistos = [];\r
            foreach (array_reverse($filas) as $fl) { // si un código se repite, vale la última fila\r
                if (isset($vistos[$fl['codigo']])) continue;\r
                $vistos[$fl['codigo']] = $fl;\r
            }\r
            foreach (array_reverse(array_values($vistos)) as $fl) {\r
                $cod = $fl['codigo'];\r
                $est = self::norm($fl['estado']);\r
                $cancelado = ($est === 'cancelado');\r
                if ($cancelado && $cancelados === 'omitir') { $omitidos++; continue; }\r
\r
                $descripcion = $fl['descripcion'] !== '' ? $fl['descripcion'] : '(sin descripción)';\r
                $lineas = array_values(array_filter(array_map([self::class, 'limpio'], preg_split('/\\n+/', preg_replace('/\\t+/', ' ', $descripcion))), function ($l) { return $l !== ''; }));\r
                $titulo = $lineas[0] ?? $descripcion;\r
                for ($i = 1; $i < count($lineas) && (mb_substr($titulo, -1) === ':' || mb_strlen($titulo) < 12) && mb_strlen($titulo) < 80; $i++) $titulo .= ' ' . $lineas[$i]; // «Cambios del cliente:» solo no dice nada\r
                if (mb_strlen($titulo) > 110) { $corte = mb_substr($titulo, 0, 110); $sp = mb_strrpos($corte, ' '); $titulo = rtrim(mb_substr($corte, 0, $sp > 60 ? $sp : 110), " ,;:.-") . '…'; }\r
                $titulo = ltrim($titulo, '*•-· ');\r
\r
                $inicio = self::fechaSolo($fl['inicio']); $fin = self::fechaSolo($fl['fin']);\r
                if ($inicio !== null && $fin === null) { $fin = $inicio; $avisos[] = "$cod: tenía inicio pero no fin; se usó el inicio como fin."; }\r
                if ($inicio === null && $fin !== null) { $inicio = $fin; $avisos[] = "$cod: tenía fin pero no inicio; se usó el fin como inicio."; }\r
                if ($inicio !== null && $fin < $inicio) { $avisos[] = "$cod: el fin ($fin) era anterior al inicio ($inicio); se intercambiaron."; [$inicio, $fin] = [$fin, $inicio]; }\r
\r
                $responsables = [];\r
                foreach (preg_split('/[,\\n]+/', $fl['asignado']) as $t) { $rid = $resolver($t); if ($rid !== null) $responsables[$rid] = true; }\r
                $responsables = array_keys($responsables);\r
\r
                // estado en la plataforma\r
                $nota = null;\r
                if ($cancelado) { $codEstado = 'PENDIENTE'; $responsables = []; $inicio = $fin = null; }\r
                else {\r
                    switch ($est) {\r
                        case 'terminado': $codEstado = 'TERMINADO'; break;\r
                        case 'calidad': $codEstado = 'CALIDAD'; break;\r
                        case 'proceso': $codEstado = 'EN_DESARROLLO'; break;\r
                        case 'pausa': $codEstado = 'EN_DESARROLLO'; $nota = 'Estaba EN PAUSA en Smartsheet.'; break;\r
                        default: $codEstado = 'PENDIENTE';\r
                    }\r
                    if (in_array($codEstado, ['EN_DESARROLLO', 'CALIDAD'], true) && (!$responsables || $inicio === null)) {\r
                        $avisos[] = "$cod: «{$fl['estado']}» sin responsable o sin fechas; se importa como Pendiente.";\r
                        $nota = 'En Smartsheet estaba en «' . $fl['estado'] . '» pero sin responsable o sin fechas, así que aquí queda Pendiente hasta que el coordinador lo asigne.';\r
                        $codEstado = 'PENDIENTE';\r
                    }\r
                    if ($codEstado === 'PENDIENTE') {\r
                        if ($responsables && $inicio !== null && $fin !== null) $codEstado = 'ASIGNADO';\r
                        elseif ($responsables) { $nota = 'Responsable sugerido en Smartsheet: ' . implode(', ', array_map([self::class, 'limpio'], preg_split('/[,\\n]+/', $fl['asignado']))) . ' (aún sin fechas, no se asignó).'; $responsables = []; }\r
                    }\r
                }\r
                // un Pendiente no lleva fechas (las fija el coordinador al asignar)\r
                if ($codEstado === 'PENDIENTE') { $inicio = $fin = null; }\r
\r
                $creado = self::utcDesdeEcuador($fl['registro']) ?: gmdate('Y-m-d H:i:s');\r
                $terminadoEn = null;\r
                if ($codEstado === 'TERMINADO') {\r
                    $e = self::fechaSolo($fl['entrega']);\r
                    // la entrega puede traer hora (Excel de Smartsheet) o solo el día (CSV): sin hora se toma el mediodía\r
                    $terminadoEn = $e ? self::utcDesdeEcuador(preg_match('/\\d:\\d\\d/', $fl['entrega']) ? $fl['entrega'] : $fl['entrega'] . ' 12:00 PM') : ($fin ? $fin . ' 17:00:00' : $creado);\r
                    if ($terminadoEn < $creado) $terminadoEn = $creado;\r
                }\r
                // Un Terminado sin responsable ni fechas es un cierre administrativo (se limpió la hoja): no se inventa una fecha de entrega, para no\r
                // distorsionar «tiempo de entrega» ni «terminados del mes» en Indicadores.\r
                if ($codEstado === 'TERMINADO' && !$responsables && $inicio === null) { $terminadoEn = null; $cierresAdmin[] = $cod; $nota = trim(($nota ? $nota . ' ' : '') . 'Cierre administrativo: figuraba Terminado en Smartsheet sin responsable ni fechas.'); }\r
                $cliente = $fl['cliente'] !== '' ? ($clienteId[self::norm($fl['cliente'])] ?? null) : null;\r
                $eliminado = $cancelado ? gmdate('Y-m-d H:i:s') : null;\r
\r
                $hNuevo = [];\r
                foreach (preg_split('/\\n+/', $fl['herramientas']) as $h) {\r
                    $hid = $herr[self::norm($h)] ?? null;\r
                    if ($hid !== null) $hNuevo[$hid] = $hid;\r
                    elseif (self::limpio($h) !== '') $avisos[] = "$cod: herramienta desconocida «" . self::limpio($h) . '» (no se asignó).';\r
                }\r
                $hNuevo = array_values($hNuevo); sort($hNuevo);\r
\r
                $com = $fl['comentarios'];\r
                $esAuto = $com !== '' && stripos($com, 'Cargado desde antigua hoja') === 0 && stripos($com, 'no hay adjuntos') !== false && mb_strlen($com) < 80;\r
                $textoCom = ($com !== '' && !$esAuto) ? '[Smartsheet] ' . $com : null;\r
                $claveEstado = $cancelado ? 'CANCELADO (papelera)' : $codEstado;\r
\r
                if ($actualizar && isset($yaExiste[$cod])) {\r
                    $id = $yaExiste[$cod];\r
                    $prev = Db::una('SELECT estado_actual_id, eliminado_en, fecha_inicio, fecha_fin, terminado_en, cliente_id, creado_por FROM requerimientos WHERE id = ?', [$id]);\r
                    $solId = $resolverSolicitante($fl['solicitante'], $fl['email']);\r
                    $solPrev = Solicitud::de([$id])[$id] ?? ['direccion' => null, 'correo' => null];\r
                    $respPrev = array_map('intval', array_column(Db::todas('SELECT usuario_id FROM rq_responsables WHERE rq_id = ?', [$id]), 'usuario_id')); sort($respPrev);\r
                    $respNuevo = array_map('intval', $responsables); sort($respNuevo);\r
                    $hPrev = array_map('intval', array_column(Db::todas('SELECT herramienta_id FROM rq_herramientas WHERE rq_id = ?', [$id]), 'herramienta_id')); sort($hPrev);\r
                    $elimNuevo = $cancelado ? ($prev['eliminado_en'] ?: gmdate('Y-m-d H:i:s')) : null;\r
                    $cambios = [];\r
                    if ((int) $prev['estado_actual_id'] !== $estado[$codEstado]) $cambios[] = 'estado';\r
                    if ($prev['fecha_inicio'] !== $inicio || $prev['fecha_fin'] !== $fin) $cambios[] = 'fechas';\r
                    if ((int) $prev['cliente_id'] !== (int) $cliente) $cambios[] = 'cliente';\r
                    if ($respPrev !== $respNuevo) $cambios[] = 'responsables';\r
                    if ($hPrev !== $hNuevo) $cambios[] = 'herramientas';\r
                    if (($prev['eliminado_en'] === null) !== ($elimNuevo === null)) $cambios[] = $cancelado ? 'a la papelera' : 'fuera de la papelera';\r
                    if (substr((string) $prev['terminado_en'], 0, 19) !== substr((string) $terminadoEn, 0, 19)) $cambios[] = 'cierre';\r
                    if ($solId !== null && (int) $prev['creado_por'] !== $solId) $cambios[] = 'creado por';\r
                    if ($fl['direccion'] !== '' && (string) $solPrev['direccion'] !== $fl['direccion']) $cambios[] = 'dirección';\r
                    if ($cambios) {\r
                        Db::ejecutar('UPDATE requerimientos SET cliente_id = ?, fecha_inicio = ?, fecha_fin = ?, estado_actual_id = ?, terminado_en = ?, eliminado_en = ?, creado_por = ?, version = version + 1, actualizado_en = NOW(6) WHERE id = ?',\r
                            [$cliente, $inicio, $fin, $estado[$codEstado], $terminadoEn, $elimNuevo, $solId ?? $prev['creado_por'], $id]);\r
                        Solicitud::guardar($id, $fl['direccion'], $fl['email']);\r
                        if ($respPrev !== $respNuevo) {\r
                            Db::ejecutar('DELETE FROM rq_responsables WHERE rq_id = ?', [$id]);\r
                            foreach ($responsables as $rid) Db::ejecutar('INSERT INTO rq_responsables (rq_id, usuario_id) VALUES (?, ?)', [$id, $rid]);\r
                        }\r
                        if ($hPrev !== $hNuevo) {\r
                            Db::ejecutar('DELETE FROM rq_herramientas WHERE rq_id = ?', [$id]);\r
                            foreach ($hNuevo as $hid) Db::ejecutar('INSERT INTO rq_herramientas (rq_id, herramienta_id) VALUES (?, ?)', [$id, $hid]);\r
                        }\r
                        if ((int) $prev['estado_actual_id'] !== $estado[$codEstado]) {\r
                            Db::ejecutar('INSERT INTO rq_historial_estados (rq_id, estado_anterior_id, estado_nuevo_id, usuario_id, comentario) VALUES (?, ?, ?, ?, ?)',\r
                                [$id, (int) $prev['estado_actual_id'], $estado[$codEstado], $creador['id'], 'Actualizado desde Smartsheet (estado allí: ' . ($fl['estado'] ?: '—') . ')']);\r
                        }\r
                        $actualizados++;\r
                        $detalleCambios[] = "$cod: " . implode(', ', $cambios);\r
                        $estr = [];\r
                        foreach ($cambios as $cmb) {\r
                            if ($cmb === 'estado') $estr[] = ['campo' => 'estado', 'antes' => $nombreDe('estados', $prev['estado_actual_id']), 'despues' => $nombreDe('estados', $estado[$codEstado])];\r
                            elseif ($cmb === 'fechas') $estr[] = ['campo' => 'fechas', 'antes' => $diaEc($prev['fecha_inicio']) . ' → ' . $diaEc($prev['fecha_fin']), 'despues' => $diaEc($inicio) . ' → ' . $diaEc($fin)];\r
                            elseif ($cmb === 'cliente') $estr[] = ['campo' => 'cliente', 'antes' => $nombreDe('clientes', $prev['cliente_id']), 'despues' => $nombreDe('clientes', $cliente)];\r
                            elseif ($cmb === 'responsables') $estr[] = ['campo' => 'responsables', 'antes' => $nombres('usuarios', $respPrev), 'despues' => $nombres('usuarios', $respNuevo)];\r
                            elseif ($cmb === 'herramientas') $estr[] = ['campo' => 'herramientas', 'antes' => $nombres('herramientas', $hPrev), 'despues' => $nombres('herramientas', $hNuevo)];\r
                            elseif ($cmb === 'cierre') $estr[] = ['campo' => 'cierre real', 'antes' => $cierreEc($prev['terminado_en']), 'despues' => $cierreEc($terminadoEn)];\r
                            elseif ($cmb === 'creado por') $estr[] = ['campo' => 'creado por', 'antes' => $nombreDe('usuarios', $prev['creado_por']), 'despues' => $nombreDe('usuarios', $solId)];\r
                            elseif ($cmb === 'dirección') $estr[] = ['campo' => 'dirección', 'antes' => (string) $solPrev['direccion'] ?: '—', 'despues' => $fl['direccion']];\r
                            else $estr[] = ['campo' => $cmb, 'antes' => '', 'despues' => ''];\r
                        }\r
                        $cambiosDetalle[] = ['codigo' => $cod, 'id' => $id, 'cambios' => $estr];                    } else {\r
                        $sinCambios[] = $cod;\r
                    }\r
                    if ($textoCom !== null && !Db::una('SELECT 1 FROM rq_comentarios WHERE rq_id = ? AND texto = ? LIMIT 1', [$id, $textoCom])) {\r
                        Db::ejecutar('INSERT INTO rq_comentarios (rq_id, usuario_id, texto) VALUES (?, ?, ?)', [$id, $creador['id'], $textoCom]);\r
                        $comentarios++;\r
                    }\r
                    $maxNumero = max($maxNumero, (int) substr($cod, 4));\r
                    if ($cancelado) $papelera++;\r
                    $porEstado[$claveEstado] = ($porEstado[$claveEstado] ?? 0) + 1;\r
                    continue;\r
                }\r
\r
                $solId = $resolverSolicitante($fl['solicitante'], $fl['email']);\r
                $id = Db::insertar('INSERT INTO requerimientos (codigo, titulo, cliente_id, fecha_inicio, fecha_fin, estado_actual_id, creado_por, version, eliminado_en, creado_en, actualizado_en, terminado_en)\r
                                    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)',\r
                    [$cod, $titulo, $cliente, $inicio, $fin, $estado[$codEstado], $solId ?? $creador['id'], $eliminado, $creado, $terminadoEn ?: $creado, $terminadoEn]);\r
                Solicitud::guardar($id, $fl['direccion'], $fl['email']);\r
                $maxNumero = max($maxNumero, (int) substr($cod, 4));\r
                foreach ($hNuevo as $hid) Db::ejecutar('INSERT IGNORE INTO rq_herramientas (rq_id, herramienta_id) VALUES (?, ?)', [$id, $hid]);\r
                foreach ($responsables as $rid) Db::ejecutar('INSERT INTO rq_responsables (rq_id, usuario_id) VALUES (?, ?)', [$id, $rid]);\r
\r
                // especificación: quién lo pidió + la descripción completa + datos de la hoja\r
                $p = function ($partes) { return ['type' => 'paragraph', 'content' => $partes]; };\r
                $t = function ($txt, $negrita = false) { $n = ['type' => 'text', 'text' => $txt]; if ($negrita) $n['marks'] = [['type' => 'bold']]; return $n; };\r
                $doc = ['type' => 'doc', 'content' => []];\r
                $cabeza = [];\r
                if ($fl['solicitante'] !== '') { $cabeza[] = $t('Solicitado por: ', true); $cabeza[] = $t($fl['solicitante'] . ($fl['email'] !== '' ? ' (' . mb_strtolower($fl['email']) . ')' : '')); }\r
                if ($fl['direccion'] !== '') { if ($cabeza) $cabeza[] = $t(' · '); $cabeza[] = $t('Dirección: ', true); $cabeza[] = $t($fl['direccion']); }\r
                if ($cabeza) $doc['content'][] = $p($cabeza);\r
                $doc['content'][] = $p([$t('Descripción de la solicitud', true)]);\r
                foreach ($lineas as $l) $doc['content'][] = $p([$t($l)]);\r
                $datos = [];\r
                if (self::fechaSolo($fl['entrega'])) $datos[] = 'Entrega al cliente: ' . self::fechaSolo($fl['entrega']);\r
                if ($fl['duracion'] !== '') $datos[] = 'Duración: ' . $fl['duracion'];\r
                if ($fl['avance'] !== '') $datos[] = 'Avance: ' . $fl['avance'];\r
                if ($nota) $datos[] = $nota;\r
                $datos[] = 'Importado de Smartsheet (estado allí: ' . ($fl['estado'] ?: '—') . ').';\r
                $doc['content'][] = $p([$t(implode(' · ', $datos))]);\r
                $json = json_encode($doc, JSON_UNESCAPED_UNICODE);\r
                Db::ejecutar('INSERT INTO rq_contenidos (rq_id, contenido, resumen_texto, actualizado_por, version, creado_en, actualizado_en) VALUES (?, ?, ?, ?, 0, ?, ?)',\r
                    [$id, $json, TextoPlano::extracto(json_decode($json), 300), $creador['id'], $creado, $creado]);\r
\r
                // historial de estados\r
                Db::ejecutar('INSERT INTO rq_historial_estados (rq_id, estado_anterior_id, estado_nuevo_id, usuario_id, comentario, creado_en) VALUES (?, NULL, ?, ?, ?, ?)',\r
                    [$id, $estado['PENDIENTE'], $creador['id'], 'Registrado (cargado desde Smartsheet)', $creado]);\r
                if ($codEstado !== 'PENDIENTE') {\r
                    Db::ejecutar('INSERT INTO rq_historial_estados (rq_id, estado_anterior_id, estado_nuevo_id, usuario_id, comentario, creado_en) VALUES (?, ?, ?, ?, ?, ?)',\r
                        [$id, $estado['PENDIENTE'], $estado[$codEstado], $creador['id'], 'Estado en Smartsheet: ' . ($fl['estado'] ?: '—'), $terminadoEn ?: $creado]);\r
                }\r
                if ($textoCom !== null) {\r
                    Db::ejecutar('INSERT INTO rq_comentarios (rq_id, usuario_id, texto, creado_en) VALUES (?, ?, ?, ?)', [$id, $creador['id'], $textoCom, $creado]);\r
                    $comentarios++;\r
                }\r
                if ($cancelado) $papelera++;\r
                $importados++;\r
                $nuevosDetalle[] = ['codigo' => $cod, 'titulo' => $titulo, 'estado' => $cancelado ? 'Papelera (cancelado)' : $nombreDe('estados', $estado[$codEstado])];\r
                $porEstado[$claveEstado] = ($porEstado[$claveEstado] ?? 0) + 1;\r
            }\r
\r
            // --- el contador de códigos de la plataforma sigue desde el más alto\r
            $c = (int) Db::valor("SELECT valor FROM contadores WHERE nombre = 'RQ'");\r
            if ($maxNumero > $c) Db::ejecutar("UPDATE contadores SET valor = ? WHERE nombre = 'RQ'", [$maxNumero]);\r
\r
            $viejos = [];\r
            foreach ($vistos as $fl) {\r
                if (self::norm($fl['estado']) === 'pendiente' && trim($fl['asignado']) === '' && (self::utcDesdeEcuador($fl['registro']) ?: '9') < gmdate('Y-m-d', strtotime('-90 days'))) $viejos[] = $fl['codigo'];\r
            }\r
\r
            $informe = [\r
                'aplicado' => $aplicar, 'filas' => count($vistos), 'borrados' => $borrados,\r
                'nuevos' => $importados, 'actualizados' => $actualizados, 'sinCambios' => count($sinCambios), 'detalleCambios' => $detalleCambios, 'cambios' => $cambiosDetalle, 'nuevosDetalle' => $nuevosDetalle,\r
                'omitidos' => $omitidos, 'papelera' => $papelera, 'comentarios' => $comentarios,\r
                'porEstado' => $porEstado, 'contador' => max($c, $maxNumero),\r
                'clientesNuevos' => $clientesNuevos, 'personasCreadas' => $creados, 'solicitantesCreados' => $solicitantesCreados, 'personasReconocidas' => count($mapa),\r
                'cierresAdministrativos' => count($cierresAdmin), 'pendientesViejos' => $viejos, 'avisos' => $avisos,\r
            ];\r
            if ($aplicar) $pdo->commit(); else $pdo->rollBack();\r
            return $informe;\r
        } catch (Throwable $e) {\r
            if ($pdo->inTransaction()) $pdo->rollBack();\r
            throw $e;\r
        }\r
    }\r
}\r
`,Jwt_default=`<?php\r
\r
/** JWT propio de la aplicación (HS256, mismo formato que emitía el backend Java). */\r
class Jwt\r
{\r
    const EMISOR = 'gestor-rq';\r
\r
    public static function b64($datos)\r
    {\r
        return rtrim(strtr(base64_encode($datos), '+/', '-_'), '=');\r
    }\r
\r
    public static function b64Decodificar($texto)\r
    {\r
        $relleno = strlen($texto) % 4;\r
        if ($relleno) $texto .= str_repeat('=', 4 - $relleno);\r
        return base64_decode(strtr($texto, '-_', '+/'), true);\r
    }\r
\r
    private static function secreto()\r
    {\r
        $s = (string) Config::get('JWT_SECRET', '');\r
        if (strlen($s) < 32) {\r
            throw new RuntimeException('JWT_SECRET debe definirse con al menos 32 caracteres');\r
        }\r
        return $s;\r
    }\r
\r
    public static function emitir(array $usuario)\r
    {\r
        $ahora = time();\r
        $claims = [\r
            'iss' => self::EMISOR,\r
            'sub' => (string) $usuario['id'],\r
            'iat' => $ahora,\r
            'exp' => $ahora + 60 * (int) Config::get('JWT_TTL_MINUTES', 480),\r
            'correo' => $usuario['correo'],\r
            'nombre' => $usuario['nombre'],\r
            'roles' => array_values($usuario['roles']),\r
        ];\r
        $cabecera = self::b64(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));\r
        $cuerpo = self::b64(json_encode($claims, JSON_UNESCAPED_UNICODE));\r
        $firma = self::b64(hash_hmac('sha256', "$cabecera.$cuerpo", self::secreto(), true));\r
        return "$cabecera.$cuerpo.$firma";\r
    }\r
\r
    /** @return array|null datos del usuario si el token es válido y no ha vencido */\r
    public static function validar($token)\r
    {\r
        $partes = explode('.', (string) $token);\r
        if (count($partes) !== 3) return null;\r
        list($cabecera, $cuerpo, $firma) = $partes;\r
        $h = json_decode((string) self::b64Decodificar($cabecera), true);\r
        if (!is_array($h) || ($h['alg'] ?? '') !== 'HS256') return null; // nunca aceptar "none" ni otros algoritmos\r
        $esperada = self::b64(hash_hmac('sha256', "$cabecera.$cuerpo", self::secreto(), true));\r
        if (!hash_equals($esperada, $firma)) return null;\r
        $c = json_decode((string) self::b64Decodificar($cuerpo), true);\r
        if (!is_array($c) || ($c['iss'] ?? '') !== self::EMISOR) return null;\r
        if (!isset($c['exp']) || $c['exp'] < time()) return null;\r
        if (!isset($c['sub']) || !ctype_digit((string) $c['sub'])) return null;\r
        return [\r
            'id' => (int) $c['sub'],\r
            'correo' => $c['correo'] ?? '',\r
            'nombre' => $c['nombre'] ?? '',\r
            'roles' => is_array($c['roles'] ?? null) ? $c['roles'] : [],\r
        ];\r
    }\r
}\r
`,Kpis_default=`<?php\r
\r
/**\r
 * Indicadores del área de desarrollo (solo coordinador y administrador): cómo va todo, quién está libre u ocupado y dónde hay cuellos de botella.\r
 * Son consultas agregadas (pocas y ligeras: el hosting se comparte con otras aplicaciones). Se calculan al pedirlos; el frontend no refresca antes de 60 s.\r
 *\r
 * Carga de una persona = RQs suyos en Asignado + En desarrollo (En Calidad espera al coordinador, no cuenta como carga).\r
 *   0 → LIBRE · 1..LIMITE_CARGA → NORMAL · más de LIMITE_CARGA → SATURADO (cuello de botella).\r
 */\r
class Kpis\r
{\r
    const LIMITE_CARGA = 5;\r
    const DIAS_SIN_MOVIMIENTO = 5;\r
    const LIMITE_LISTAS = 30;\r
\r
    public static function resumen($p, $u)\r
    {\r
        Alertas::revisar(true);\r
        $hoy = Util::hoy();\r
        $manana = date('Y-m-d', strtotime($hoy . ' +1 day'));\r
\r
        // ---- por estado\r
        $estados = Db::todas(\r
            'SELECT e.id, e.codigo, e.nombre, e.color, e.es_final, COUNT(r.id) AS n\r
             FROM estados e LEFT JOIN requerimientos r ON r.estado_actual_id = e.id AND r.eliminado_en IS NULL\r
             GROUP BY e.id, e.codigo, e.nombre, e.color, e.es_final, e.orden ORDER BY e.orden'\r
        );\r
        $porEstado = [];\r
        $activos = 0;\r
        $terminados = 0;\r
        $sinAsignar = 0;\r
        foreach ($estados as $e) {\r
            $n = (int) $e['n'];\r
            $porEstado[] = ['codigo' => $e['codigo'], 'nombre' => $e['nombre'], 'color' => $e['color'], 'cantidad' => $n];\r
            if (Util::bool($e['es_final'])) $terminados += $n;\r
            else $activos += $n;\r
            if ($e['codigo'] === 'PENDIENTE') $sinAsignar = $n;\r
        }\r
\r
        // ---- plazos (solo RQs no terminados con fecha de fin)\r
        $filasPlazo = Db::todas(\r
            'SELECT r.id, r.codigo, r.titulo, r.fecha_fin, e.nombre AS estado, e.color AS estado_color\r
             FROM requerimientos r JOIN estados e ON e.id = r.estado_actual_id\r
             WHERE r.eliminado_en IS NULL AND e.es_final = 0 AND r.fecha_fin IS NOT NULL AND r.fecha_fin <= ?\r
             ORDER BY r.fecha_fin ASC, r.id ASC LIMIT ' . (self::LIMITE_LISTAS * 2),\r
            [$manana]\r
        );\r
        $sinMov = Db::todas(\r
            'SELECT r.id, r.codigo, r.titulo, r.actualizado_en, e.nombre AS estado, e.color AS estado_color\r
             FROM requerimientos r JOIN estados e ON e.id = r.estado_actual_id\r
             WHERE r.eliminado_en IS NULL AND e.codigo IN (\\'ASIGNADO\\', \\'EN_DESARROLLO\\') AND r.actualizado_en < ?\r
             ORDER BY r.actualizado_en ASC LIMIT ' . self::LIMITE_LISTAS,\r
            [date('Y-m-d H:i:s', strtotime('-' . self::DIAS_SIN_MOVIMIENTO . ' days'))]\r
        );\r
\r
        // responsables de los RQs que se listan (una sola consulta)\r
        $ids = array_unique(array_merge(array_column($filasPlazo, 'id'), array_column($sinMov, 'id')));\r
        $resp = [];\r
        if ($ids) {\r
            foreach (Db::todas('SELECT x.rq_id, u.id, u.nombre FROM rq_responsables x JOIN usuarios u ON u.id = x.usuario_id WHERE x.rq_id IN (' . Db::marcas($ids) . ')', array_values($ids)) as $f) {\r
                $resp[(int) $f['rq_id']][] = ['usuarioId' => (int) $f['id'], 'nombre' => $f['nombre']];\r
            }\r
        }\r
        $dto = function ($f, array $extra) use ($resp) {\r
            return array_merge(['id' => (int) $f['id'], 'codigo' => $f['codigo'], 'titulo' => $f['titulo'], 'estado' => $f['estado'],\r
                'estadoColor' => $f['estado_color'], 'responsables' => $resp[(int) $f['id']] ?? []], $extra);\r
        };\r
        $vencidos = [];\r
        $porVencer = [];\r
        foreach ($filasPlazo as $f) {\r
            if ($f['fecha_fin'] < $hoy) {\r
                $vencidos[] = $dto($f, ['fechaFin' => $f['fecha_fin'], 'diasVencido' => Util::dias($f['fecha_fin'], $hoy)]);\r
            } else {\r
                $porVencer[] = $dto($f, ['fechaFin' => $f['fecha_fin'], 'vencePronto' => $f['fecha_fin'] === $hoy ? 'hoy' : 'mañana']);\r
            }\r
        }\r
        $totalVencidos = (int) Db::valor(\r
            'SELECT COUNT(*) FROM requerimientos r JOIN estados e ON e.id = r.estado_actual_id\r
             WHERE r.eliminado_en IS NULL AND e.es_final = 0 AND r.fecha_fin < ?', [$hoy]\r
        );\r
        $sinMovimiento = array_map(function ($f) use ($dto, $hoy) {\r
            return $dto($f, ['diasSinMovimiento' => Util::dias(substr($f['actualizado_en'], 0, 10), $hoy)]);\r
        }, $sinMov);\r
\r
        // ---- carga por persona: desarrolladores (aunque estén libres) y cualquiera con trabajo activo\r
        $personas = Db::todas(\r
            "SELECT u.id, u.nombre,\r
                    MAX(ro.codigo = 'DESARROLLADOR') AS es_dev,\r
                    SUM(e.codigo = 'ASIGNADO') AS asignados,\r
                    SUM(e.codigo = 'EN_DESARROLLO') AS en_desarrollo,\r
                    SUM(e.codigo = 'CALIDAD') AS en_calidad,\r
                    SUM(e.es_final = 0 AND r.fecha_fin < ?) AS vencidos,\r
                    MIN(CASE WHEN e.es_final = 0 THEN r.fecha_fin END) AS proximo_fin\r
             FROM usuarios u\r
             LEFT JOIN usuario_roles ur ON ur.usuario_id = u.id LEFT JOIN roles ro ON ro.id = ur.rol_id\r
             LEFT JOIN rq_responsables x ON x.usuario_id = u.id\r
             LEFT JOIN requerimientos r ON r.id = x.rq_id AND r.eliminado_en IS NULL\r
             LEFT JOIN estados e ON e.id = r.estado_actual_id\r
             WHERE u.activo = 1\r
             GROUP BY u.id, u.nombre\r
             HAVING es_dev = 1 OR SUM(e.codigo IN ('ASIGNADO', 'EN_DESARROLLO', 'CALIDAD')) > 0\r
                 OR u.id IN (SELECT responsable_id FROM rq_fases WHERE estado IN ('ASIGNADO', 'EN_DESARROLLO') AND responsable_id IS NOT NULL)\r
             ORDER BY u.nombre",\r
            [$hoy]\r
        );\r
        // fases activas por persona (cada fase asignada cuenta como una unidad de trabajo) y soportes del mes\r
        $fasesDe = [];\r
        foreach (Db::todas(\r
            "SELECT f.responsable_id, COUNT(*) AS n, SUM(f.fecha_fin < ?) AS vencidas, MIN(f.fecha_fin) AS proximo\r
             FROM rq_fases f JOIN requerimientos r ON r.id = f.rq_id AND r.eliminado_en IS NULL\r
             WHERE f.responsable_id IS NOT NULL AND f.estado IN ('ASIGNADO', 'EN_DESARROLLO') GROUP BY f.responsable_id", [$hoy]) as $a) {\r
            $fasesDe[(int) $a['responsable_id']] = $a;\r
        }\r
        $soportesDe = [];\r
        foreach (Db::todas(\r
            'SELECT usuario_id, COUNT(*) AS n, SUM(cierre IS NULL) AS abiertos,\r
                    SUM(cierre IS NULL AND TIMESTAMPDIFF(MINUTE, inicio, NOW(6)) >= ' . Soportes::ESTANCADO_MIN . ') AS estancados,\r
                    COALESCE(SUM(COALESCE(minutos, LEAST(TIMESTAMPDIFF(MINUTE, inicio, NOW(6)), ' . Soportes::MINUTOS_POR_DEFECTO_MAX . '))), 0) AS minutos\r
             FROM soportes WHERE inicio >= ? OR cierre IS NULL GROUP BY usuario_id', [date('Y-m-01 00:00:00')]) as $a) {\r
            $soportesDe[(int) $a['usuario_id']] = $a;\r
        }\r
        $nombres = [];\r
        foreach ($personas as $f) $nombres[(int) $f['id']] = true;\r
        $faltan = array_diff(array_keys($fasesDe + $soportesDe), array_keys($nombres));\r
        if ($faltan) {\r
            foreach (Db::todas('SELECT id, nombre FROM usuarios WHERE activo = 1 AND id IN (' . Db::marcas($faltan) . ')', array_values($faltan)) as $x) {\r
                $personas[] = ['id' => $x['id'], 'nombre' => $x['nombre'], 'asignados' => 0, 'en_desarrollo' => 0, 'en_calidad' => 0, 'vencidos' => 0, 'proximo_fin' => null];\r
            }\r
        }\r
        $carga = [];\r
        $minutosSoporte = 0;\r
        $soportesMes = 0;\r
        foreach ($personas as $f) {\r
            $uid = (int) $f['id'];\r
            $asig = (int) $f['asignados'];\r
            $dev = (int) $f['en_desarrollo'];\r
            $fa = $fasesDe[$uid] ?? null;\r
            $so = $soportesDe[$uid] ?? null;\r
            $activosPersona = $asig + $dev + ($fa ? (int) $fa['n'] : 0);\r
            $proximo = $f['proximo_fin'];\r
            if ($fa && $fa['proximo'] !== null && ($proximo === null || $fa['proximo'] < $proximo)) $proximo = $fa['proximo'];\r
            $carga[] = [\r
                'usuarioId' => $uid, 'nombre' => $f['nombre'],\r
                'asignados' => $asig, 'enDesarrollo' => $dev, 'enCalidad' => (int) $f['en_calidad'],\r
                'fasesActivas' => $fa ? (int) $fa['n'] : 0, 'activos' => $activosPersona,\r
                'vencidos' => (int) $f['vencidos'] + ($fa ? (int) $fa['vencidas'] : 0), 'proximoFin' => $proximo,\r
                'soportesMes' => $so ? (int) $so['n'] : 0, 'soporteEnCurso' => $so ? (int) $so['abiertos'] : 0, 'soportesEstancados' => $so ? (int) $so['estancados'] : 0, 'minutosSoporteMes' => $so ? (int) $so['minutos'] : 0,\r
                'nivel' => self::nivel($activosPersona),\r
            ];\r
            if ($so) { $soportesMes += (int) $so['n']; $minutosSoporte += (int) $so['minutos']; }\r
        }\r
        usort($carga, function ($a, $b) {\r
            return $b['activos'] <=> $a['activos'] ?: strcmp($a['nombre'], $b['nombre']);\r
        });\r
\r
        // ---- tiempo de entrega: de la fecha de registro a la confirmación, de lo terminado en los últimos 90 días\r
        $entrega = Db::una(\r
            'SELECT COUNT(*) AS n, AVG(DATEDIFF(terminado_en, creado_en)) AS dias FROM requerimientos\r
             WHERE eliminado_en IS NULL AND terminado_en IS NOT NULL AND terminado_en >= ?',\r
            [date('Y-m-d H:i:s', strtotime('-90 days'))]\r
        );\r
        $terminadosMes = (int) Db::valor(\r
            'SELECT COUNT(*) FROM requerimientos WHERE eliminado_en IS NULL AND terminado_en >= ?', [date('Y-m-01 00:00:00')]\r
        );\r
\r
        $estancados = array_map(function ($s) {\r
            return ['id' => (int) $s['id'], 'usuarioId' => (int) $s['usuario_id'], 'usuario' => $s['nombre'], 'titulo' => $s['titulo'],\r
                'minutos' => (int) $s['minutos'], 'critico' => (int) $s['minutos'] >= Soportes::CRITICO_MIN];\r
        }, Db::todas(\r
            'SELECT s.id, s.usuario_id, s.titulo, u.nombre, TIMESTAMPDIFF(MINUTE, s.inicio, NOW(6)) AS minutos\r
             FROM soportes s JOIN usuarios u ON u.id = s.usuario_id\r
             WHERE s.cierre IS NULL AND s.inicio <= NOW(6) - INTERVAL ' . Soportes::ESTANCADO_MIN . ' MINUTE ORDER BY s.inicio ASC LIMIT 20'\r
        ));\r
        $saturados = array_values(array_filter($carga, function ($c) { return $c['nivel'] === 'SATURADO'; }));\r
        Http::json([\r
            'generadoEn' => gmdate('Y-m-d\\TH:i:s\\Z'),\r
            'limiteCarga' => self::LIMITE_CARGA,\r
            'totales' => [\r
                'activos' => $activos, 'terminados' => $terminados, 'sinAsignar' => $sinAsignar,\r
                'vencidos' => $totalVencidos, 'porVencer' => count($porVencer), 'terminadosMes' => $terminadosMes,\r
                'tiempoMedioEntregaDias' => ($entrega && (int) $entrega['n'] > 0) ? round((float) $entrega['dias'], 1) : null,\r
                'terminadosEnMuestra' => $entrega ? (int) $entrega['n'] : 0,\r
                'libres' => count(array_filter($carga, function ($c) { return $c['nivel'] === 'LIBRE'; })),\r
                'saturados' => count($saturados),\r
                'soportesMes' => $soportesMes, 'minutosSoporteMes' => $minutosSoporte, 'soportesEstancados' => count($estancados),\r
            ],\r
            'porEstado' => $porEstado,\r
            'carga' => $carga,\r
            'cuellosDeBotella' => ['personasSaturadas' => $saturados, 'sinMovimiento' => $sinMovimiento, 'diasSinMovimiento' => self::DIAS_SIN_MOVIMIENTO, 'soportesEstancados' => $estancados],\r
            'vencidos' => array_slice($vencidos, 0, self::LIMITE_LISTAS),\r
            'porVencer' => array_slice($porVencer, 0, self::LIMITE_LISTAS),\r
        ]);\r
    }\r
\r
    public static function nivel($activos)\r
    {\r
        if ($activos <= 0) return 'LIBRE';\r
        return $activos > self::LIMITE_CARGA ? 'SATURADO' : 'NORMAL';\r
    }\r
}\r
`,Microsoft_default=`<?php\r
\r
/**\r
 * Valida el id_token de Microsoft Entra ID: firma RS256 por JWKS, emisor del tenant, audiencia = client id y vigencia.\r
 * Si AZURE_TENANT_ID / AZURE_CLIENT_ID no están definidos, el login Microsoft queda deshabilitado.\r
 */\r
class Microsoft\r
{\r
    /** Solo para pruebas: JWKS inyectado ({"keys":[...]}) en lugar de descargarlo. */\r
    public static $jwksPrueba = null;\r
\r
    public static function habilitado()\r
    {\r
        return (string) Config::get('AZURE_TENANT_ID', '') !== '' && (string) Config::get('AZURE_CLIENT_ID', '') !== '';\r
    }\r
\r
    /** @return array {oid, correo, nombre} */\r
    public static function validar($idToken)\r
    {\r
        if (!self::habilitado()) {\r
            throw new NegocioException(503, 'MICROSOFT_NO_CONFIGURADO', 'El login con Microsoft aún no está configurado en este entorno');\r
        }\r
        $invalido = function () { return new NegocioException(401, 'TOKEN_INVALIDO', 'Token de Microsoft inválido'); };\r
\r
        $partes = explode('.', (string) $idToken);\r
        if (count($partes) !== 3) throw $invalido();\r
        $cab = json_decode((string) Jwt::b64Decodificar($partes[0]), true);\r
        $pay = json_decode((string) Jwt::b64Decodificar($partes[1]), true);\r
        $firma = Jwt::b64Decodificar($partes[2]);\r
        if (!is_array($cab) || !is_array($pay) || $firma === false) throw $invalido();\r
        if (($cab['alg'] ?? '') !== 'RS256' || empty($cab['kid'])) throw $invalido(); // solo RS256, nunca "none"\r
\r
        $clave = self::buscarClave($cab['kid']);\r
        if ($clave === null) throw $invalido();\r
        $pem = self::pem($clave['n'] ?? '', $clave['e'] ?? '');\r
        if ($pem === null || openssl_verify($partes[0] . '.' . $partes[1], $firma, $pem, OPENSSL_ALGO_SHA256) !== 1) throw $invalido();\r
\r
        $tenant = (string) Config::get('AZURE_TENANT_ID');\r
        $cliente = (string) Config::get('AZURE_CLIENT_ID');\r
        $ahora = time();\r
        if (($pay['iss'] ?? '') !== "https://login.microsoftonline.com/$tenant/v2.0") throw $invalido();\r
        $aud = $pay['aud'] ?? null;\r
        if (!($aud === $cliente || (is_array($aud) && in_array($cliente, $aud, true)))) throw $invalido();\r
        if (!isset($pay['exp']) || $pay['exp'] < $ahora - 60) throw $invalido();\r
        if (isset($pay['nbf']) && $pay['nbf'] > $ahora + 60) throw $invalido();\r
\r
        $correo = null;\r
        foreach (['preferred_username', 'email', 'upn'] as $c) {\r
            if (!empty($pay[$c])) { $correo = $pay[$c]; break; }\r
        }\r
        if ($correo === null) throw new NegocioException(401, 'TOKEN_INVALIDO', 'El token no incluye correo');\r
        return [\r
            'oid' => $pay['oid'] ?? null,\r
            'correo' => mb_strtolower($correo),\r
            'nombre' => !empty($pay['name']) ? $pay['name'] : $correo,\r
        ];\r
    }\r
\r
    private static function buscarClave($kid)\r
    {\r
        foreach ([false, true] as $forzar) { // si la clave no está, se vuelve a descargar una vez (rotación de claves)\r
            $jwks = self::jwks($forzar);\r
            foreach ($jwks['keys'] ?? [] as $k) {\r
                if (($k['kid'] ?? null) === $kid && ($k['kty'] ?? '') === 'RSA') return $k;\r
            }\r
            if (self::$jwksPrueba !== null) break;\r
        }\r
        return null;\r
    }\r
\r
    private static function jwks($forzar)\r
    {\r
        if (self::$jwksPrueba !== null) return self::$jwksPrueba;\r
        $tenant = (string) Config::get('AZURE_TENANT_ID');\r
        $cache = sys_get_temp_dir() . '/mintaka_jwks_' . md5($tenant) . '.json';\r
        if (!$forzar && is_file($cache) && filemtime($cache) > time() - 3600) {\r
            $d = json_decode((string) file_get_contents($cache), true);\r
            if (is_array($d)) return $d;\r
        }\r
        $url = "https://login.microsoftonline.com/$tenant/discovery/v2.0/keys";\r
        $cuerpo = null;\r
        if (function_exists('curl_init')) {\r
            $ch = curl_init($url);\r
            curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_SSL_VERIFYPEER => true]);\r
            $cuerpo = curl_exec($ch);\r
            curl_close($ch);\r
        } else {\r
            $cuerpo = @file_get_contents($url);\r
        }\r
        $d = json_decode((string) $cuerpo, true);\r
        if (!is_array($d) || empty($d['keys'])) {\r
            throw new NegocioException(503, 'MICROSOFT_NO_DISPONIBLE', 'No se pudo contactar con Microsoft para validar la sesión');\r
        }\r
        @file_put_contents($cache, json_encode($d));\r
        return $d;\r
    }\r
\r
    /** Clave pública RSA (n, e en base64url) → PEM, codificando la estructura ASN.1 a mano. */\r
    public static function pem($n, $e)\r
    {\r
        $nb = Jwt::b64Decodificar($n);\r
        $eb = Jwt::b64Decodificar($e);\r
        if ($nb === false || $eb === false || $nb === '' || $eb === '') return null;\r
        $entero = function ($b) {\r
            if (ord($b[0]) > 0x7f) $b = "\\x00" . $b;\r
            return "\\x02" . self::longitud(strlen($b)) . $b;\r
        };\r
        $rsa = "\\x30" . self::longitud(strlen($entero($nb) . $entero($eb))) . $entero($nb) . $entero($eb);\r
        $algoritmo = "\\x30\\x0d\\x06\\x09\\x2a\\x86\\x48\\x86\\xf7\\x0d\\x01\\x01\\x01\\x05\\x00";\r
        $bits = "\\x03" . self::longitud(strlen($rsa) + 1) . "\\x00" . $rsa;\r
        $der = "\\x30" . self::longitud(strlen($algoritmo . $bits)) . $algoritmo . $bits;\r
        return "-----BEGIN PUBLIC KEY-----\\n" . chunk_split(base64_encode($der), 64, "\\n") . "-----END PUBLIC KEY-----\\n";\r
    }\r
\r
    private static function longitud($n)\r
    {\r
        if ($n < 128) return chr($n);\r
        $b = ltrim(pack('N', $n), "\\x00");\r
        return chr(0x80 | strlen($b)) . $b;\r
    }\r
}\r
`,NegocioException_default=`<?php\r
\r
/** Error de regla de negocio con código estable para que el frontend pueda reaccionar. */\r
class NegocioException extends Exception\r
{\r
    public $status;\r
    public $codigo;\r
    public $campos;\r
\r
    public function __construct($status, $codigo, $mensaje, $campos = null)\r
    {\r
        parent::__construct($mensaje);\r
        $this->status = $status;\r
        $this->codigo = $codigo;\r
        $this->campos = $campos;\r
    }\r
\r
    public static function noEncontrado($que, $id)\r
    {\r
        return new self(404, 'NO_ENCONTRADO', $que . ' no encontrado: ' . $id);\r
    }\r
\r
    public static function invalido($codigo, $mensaje)\r
    {\r
        return new self(422, $codigo, $mensaje);\r
    }\r
\r
    public static function conflicto($codigo, $mensaje)\r
    {\r
        return new self(409, $codigo, $mensaje);\r
    }\r
\r
    public static function prohibido($mensaje)\r
    {\r
        return new self(403, 'PROHIBIDO', $mensaje);\r
    }\r
\r
    /** Errores de validación de campos del cuerpo (equivale a @Valid en el backend Java). */\r
    public static function validacion(array $campos)\r
    {\r
        return new self(400, 'VALIDACION', 'Datos inválidos', $campos);\r
    }\r
}\r
`,Notificaciones_default=`<?php\r
\r
/**\r
 * Campana (notificaciones), actividad global y "tiempo real".\r
 * El tiempo real es por consultas periódicas (el navegador pregunta cada pocos segundos qué hay nuevo), porque un hosting PHP\r
 * no mantiene conexiones abiertas. Los eventos se derivan de las tablas actividad y notificaciones, así que no hace falta\r
 * ningún servicio adicional.\r
 */\r
class Notificaciones\r
{\r
    private static function limite($defecto)\r
    {\r
        return min(max((int) Http::consulta('limite', $defecto), 1), 100);\r
    }\r
\r
    /** Todo lo que pasa en la plataforma (incluidos tus propios cambios), del más reciente al más antiguo. */\r
    public static function actividad($p, $u)\r
    {\r
        $filas = Db::todas('SELECT id, rq_id, tipo, mensaje, creado_en FROM actividad ORDER BY creado_en DESC, id DESC LIMIT ' . self::limite(40));\r
        Http::json(array_map(function ($a) {\r
            return ['id' => (int) $a['id'], 'rqId' => $a['rq_id'] === null ? null : (int) $a['rq_id'], 'tipo' => $a['tipo'],\r
                'mensaje' => $a['mensaje'], 'creadoEn' => Util::iso($a['creado_en'])];\r
        }, $filas));\r
    }\r
\r
    public static function listar($p, $u)\r
    {\r
        $filas = Db::todas('SELECT * FROM notificaciones WHERE usuario_id = ? ORDER BY creado_en DESC, id DESC LIMIT ' . self::limite(30), [$u['id']]);\r
        Http::json(array_map(function ($n) {\r
            return ['id' => (int) $n['id'], 'rqId' => $n['rq_id'] === null ? null : (int) $n['rq_id'], 'tipo' => $n['tipo'],\r
                'mensaje' => $n['mensaje'], 'leida' => Util::bool($n['leida']), 'creadoEn' => Util::iso($n['creado_en'])];\r
        }, $filas));\r
    }\r
\r
    public static function noLeidas($p, $u)\r
    {\r
        Http::json(['cantidad' => (int) Db::valor('SELECT COUNT(*) FROM notificaciones WHERE usuario_id = ? AND leida = 0', [$u['id']])]);\r
    }\r
\r
    public static function leida($p, $u)\r
    {\r
        Db::ejecutar('UPDATE notificaciones SET leida = 1 WHERE id = ? AND usuario_id = ?', [(int) $p['id'], $u['id']]);\r
        Http::sinContenido();\r
    }\r
\r
    public static function leerTodas($p, $u)\r
    {\r
        Db::ejecutar('UPDATE notificaciones SET leida = 1 WHERE usuario_id = ? AND leida = 0', [$u['id']]);\r
        Http::sinContenido();\r
    }\r
\r
    /**\r
     * Qué pasó desde la última consulta. Sin parámetros devuelve solo los marcadores actuales (primera consulta).\r
     * ?actividad=<último id de actividad visto>&notificacion=<último id de notificación visto>\r
     */\r
    public static function eventosDesde($p, $u)\r
    {\r
        Alertas::revisar(); // alertas de plazo y de soportes estancados: sin tareas programadas, se revisan al consultar (con freno)\r
        $tope = 200;\r
        $maxActividad = (int) Db::valor('SELECT COALESCE(MAX(id), 0) FROM actividad');\r
        $maxNotif = (int) Db::valor('SELECT COALESCE(MAX(id), 0) FROM notificaciones WHERE usuario_id = ?', [$u['id']]);\r
        $desdeA = Http::consulta('actividad');\r
        $desdeN = Http::consulta('notificacion');\r
        if ($desdeA === null || $desdeN === null || !ctype_digit((string) $desdeA) || !ctype_digit((string) $desdeN)) {\r
            Http::json(['actividad' => $maxActividad, 'notificacion' => $maxNotif, 'cambios' => [], 'notificaciones' => [], 'exceso' => false]);\r
        }\r
\r
        $cambios = Db::todas(\r
            "SELECT x.id, x.tipo, x.rq_id, r.codigo, x.actor_id, a.nombre AS actor, x.mensaje\r
             FROM actividad x LEFT JOIN requerimientos r ON r.id = x.rq_id LEFT JOIN usuarios a ON a.id = x.actor_id\r
             WHERE x.id > ? ORDER BY x.id ASC LIMIT $tope",\r
            [(int) $desdeA]\r
        );\r
        $notifs = Db::todas(\r
            "SELECT x.id, x.tipo, x.rq_id, r.codigo, x.actor_id, a.nombre AS actor, x.mensaje\r
             FROM notificaciones x LEFT JOIN requerimientos r ON r.id = x.rq_id LEFT JOIN usuarios a ON a.id = x.actor_id\r
             WHERE x.usuario_id = ? AND x.id > ? ORDER BY x.id ASC LIMIT $tope",\r
            [$u['id'], (int) $desdeN]\r
        );\r
\r
        $evento = function ($f) {\r
            return ['tipo' => $f['tipo'], 'rqId' => $f['rq_id'] === null ? null : (int) $f['rq_id'], 'codigo' => $f['codigo'],\r
                'actorId' => $f['actor_id'] === null ? null : (int) $f['actor_id'], 'actor' => $f['actor'] ?? '?', 'mensaje' => $f['mensaje']];\r
        };\r
        $ultimaA = $cambios ? (int) end($cambios)['id'] : (int) $desdeA;\r
        $ultimaN = $notifs ? (int) end($notifs)['id'] : (int) $desdeN;\r
        Http::json([\r
            'actividad' => $ultimaA,\r
            'notificacion' => $ultimaN,\r
            'cambios' => array_map($evento, $cambios),\r
            'notificaciones' => array_map($evento, $notifs),\r
            'exceso' => count($cambios) >= $tope || count($notifs) >= $tope,\r
        ]);\r
    }\r
}\r
`,Notificador_default=`<?php\r
\r
/**\r
 * Punto único para avisar de cambios en un RQ: registra la actividad y guarda la notificación de los involucrados\r
 * (si corresponde). Los navegadores se enteran consultando /api/eventos/desde (ver Eventos).\r
 * Debe llamarse DENTRO de la transacción del cambio.\r
 */\r
class Notificador\r
{\r
    /**\r
     * @param array $rq         {id, codigo, creado_por}\r
     * @param bool  $persistente true = además deja una notificación en la campana de los involucrados\r
     *                          (responsables + creador, menos quien hizo el cambio)\r
     * @param array $extra      destinatarios adicionales (ej. el recién asignado como responsable)\r
     */\r
    public static function cambio(array $rq, $tipo, $mensaje, array $actor, $persistente, array $extra = [])\r
    {\r
        $destinatarios = [];\r
        if ($persistente) {\r
            foreach (Db::todas('SELECT usuario_id FROM rq_responsables WHERE rq_id = ?', [$rq['id']]) as $r) {\r
                $destinatarios[(int) $r['usuario_id']] = true;\r
            }\r
            $destinatarios[(int) $rq['creado_por']] = true;\r
            foreach ($extra as $e) $destinatarios[(int) $e] = true;\r
            unset($destinatarios[(int) $actor['id']]);\r
        }\r
        self::emitir($rq, $tipo, $mensaje, $actor, array_keys($destinatarios), $persistente);\r
    }\r
\r
    /** Avisa EXACTAMENTE a estos usuarios (ej. los administradores ante una solicitud de eliminación). */\r
    public static function avisar(array $rq, $tipo, $mensaje, array $actor, array $destinatarios)\r
    {\r
        $ids = [];\r
        foreach ($destinatarios as $d) $ids[(int) $d] = true;\r
        unset($ids[(int) $actor['id']]);\r
        self::emitir($rq, $tipo, $mensaje, $actor, array_keys($ids), true);\r
    }\r
\r
    private static function emitir(array $rq, $tipo, $mensaje, array $actor, array $destinatarios, $persistir)\r
    {\r
        $texto = Util::recortar($mensaje, 400);\r
        Db::ejecutar('INSERT INTO actividad (rq_id, tipo, mensaje, actor_id) VALUES (?, ?, ?, ?)', [$rq['id'], $tipo, $texto, $actor['id']]);\r
        if ($persistir) {\r
            foreach ($destinatarios as $uid) {\r
                Db::ejecutar('INSERT INTO notificaciones (usuario_id, rq_id, tipo, mensaje, actor_id) VALUES (?, ?, ?, ?, ?)',\r
                    [$uid, $rq['id'], $tipo, $texto, $actor['id']]);\r
            }\r
        }\r
    }\r
}\r
`,Paginas_default=`<?php\r
\r
/** Páginas de documentación estilo Notion: notas de un RQ, privadas (solo su dueño) o compartidas con todo el equipo. */\r
class Paginas\r
{\r
    const LARGO_EXTRACTO = 240;\r
    private static $AMBITOS = ['RQ', 'PRIVADA', 'COMPARTIDA'];\r
\r
    // ------------------------------------------------------------------ lectura\r
\r
    /** ?ambito=RQ&rqId=… | ?ambito=PRIVADA | ?ambito=COMPARTIDA | ?q=texto (busca en todo lo visible) */\r
    public static function listar($p, $u)\r
    {\r
        $ambito = Http::consulta('ambito');\r
        $rqId = Http::consulta('rqId');\r
        $q = Http::consulta('q');\r
        if ($q !== null && trim($q) !== '') {\r
            $like = Util::like($q);\r
            $filas = Db::todas(\r
                "SELECT * FROM paginas p WHERE p.eliminado_en IS NULL\r
                   AND (LOWER(p.titulo) LIKE ? " . Rqs::ESC . " OR LOWER(COALESCE(p.resumen_texto, '')) LIKE ? " . Rqs::ESC . ")\r
                   AND (p.ambito = 'COMPARTIDA'\r
                        OR (p.ambito = 'PRIVADA' AND p.propietario_id = ?)\r
                        OR (p.ambito = 'RQ' AND p.rq_id IN (SELECT r.id FROM requerimientos r WHERE r.eliminado_en IS NULL)))\r
                 ORDER BY p.actualizado_en DESC LIMIT 100",\r
                [$like, $like, $u['id']]\r
            );\r
        } elseif ($ambito === 'RQ') {\r
            if ($rqId === null || !ctype_digit($rqId)) {\r
                $filas = Db::todas(\r
                    "SELECT * FROM paginas p WHERE p.eliminado_en IS NULL AND p.ambito = 'RQ'\r
                       AND p.rq_id IN (SELECT r.id FROM requerimientos r WHERE r.eliminado_en IS NULL)\r
                     ORDER BY p.actualizado_en DESC LIMIT 100"\r
                ); // todas las notas de RQs (más recientes)\r
            } else {\r
                Rqs::cargar((int) $rqId);\r
                $filas = Db::todas('SELECT * FROM paginas WHERE rq_id = ? AND eliminado_en IS NULL ORDER BY actualizado_en DESC', [(int) $rqId]);\r
            }\r
        } elseif ($ambito === 'PRIVADA') {\r
            $filas = Db::todas("SELECT * FROM paginas WHERE ambito = 'PRIVADA' AND propietario_id = ? AND eliminado_en IS NULL ORDER BY actualizado_en DESC", [$u['id']]);\r
        } elseif ($ambito === 'COMPARTIDA') {\r
            $filas = Db::todas("SELECT * FROM paginas WHERE ambito = 'COMPARTIDA' AND eliminado_en IS NULL ORDER BY actualizado_en DESC");\r
        } else {\r
            throw NegocioException::invalido('AMBITO_REQUERIDO', 'Indica el ámbito o un texto de búsqueda');\r
        }\r
        Http::json(self::resumenes($filas));\r
    }\r
\r
    public static function detalle($p, $u)\r
    {\r
        $pag = self::visible((int) $p['id'], $u);\r
        Http::json(self::armarDetalle($pag, self::puedeEditar($pag, $u)));\r
    }\r
\r
    // ---------------------------------------------------------------- escritura\r
\r
    public static function crear($p, $u)\r
    {\r
        $b = Http::cuerpo();\r
        $ambito = $b->ambito ?? null;\r
        if (!is_string($ambito) || !in_array($ambito, self::$AMBITOS, true)) throw NegocioException::invalido('AMBITO_REQUERIDO', 'Indica el ámbito de la página');\r
        $rqId = isset($b->rqId) ? (int) $b->rqId : null;\r
        $rq = null;\r
        if ($ambito === 'RQ') {\r
            if ($rqId === null) throw NegocioException::invalido('RQ_REQUERIDO', 'Una nota de RQ necesita el RQ');\r
            $rq = Rqs::cargar($rqId);\r
        } elseif ($rqId !== null) {\r
            throw NegocioException::invalido('RQ_NO_PERMITIDO', 'Solo las páginas de ámbito RQ se vinculan a un requerimiento');\r
        }\r
        $contenido = $b->contenido ?? null;\r
        $id = Db::transaccion(function () use ($b, $u, $ambito, $rqId, $rq, $contenido) {\r
            $titulo = self::tituloLimpio($b->titulo ?? null);\r
            $id = Db::insertar(\r
                'INSERT INTO paginas (rq_id, ambito, titulo, icono, contenido, resumen_texto, propietario_id, actualizado_por, version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)',\r
                [$rqId, $ambito, $titulo, self::iconoLimpio($b->icono ?? null), self::json($contenido),\r
                    TextoPlano::extracto($contenido, self::LARGO_EXTRACTO), $u['id'], $u['id']]\r
            );\r
            if ($rq !== null) Notificador::cambio($rq, 'NOTA', $u['nombre'] . ' creó la nota «' . $titulo . '» en ' . $rq['codigo'], $u, false);\r
            return $id;\r
        });\r
        Http::json(self::armarDetalle(Db::una('SELECT * FROM paginas WHERE id = ?', [$id]), true), 201);\r
    }\r
\r
    public static function actualizar($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        $b = Http::cuerpo();\r
        Db::transaccion(function () use ($id, $b, $u) {\r
            Db::una('SELECT id FROM paginas WHERE id = ? FOR UPDATE', [$id]);\r
            $pag = self::visible($id, $u);\r
            if (!self::puedeEditar($pag, $u)) throw NegocioException::prohibido('No puedes editar esta página');\r
            if (isset($b->version) && (int) $b->version !== (int) $pag['version']) {\r
                throw NegocioException::conflicto('CONFLICTO_VERSION', 'Alguien más modificó esta página. Recarga e inténtalo de nuevo.');\r
            }\r
            $titulo = isset($b->titulo) ? self::tituloLimpio($b->titulo) : $pag['titulo'];\r
            $icono = self::iconoLimpio($b->icono ?? null);\r
            $contenido = $pag['contenido'];\r
            $resumen = $pag['resumen_texto'];\r
            if (isset($b->contenido)) {\r
                $contenido = self::json($b->contenido);\r
                $resumen = TextoPlano::extracto($b->contenido, self::LARGO_EXTRACTO);\r
            }\r
            Db::ejecutar('UPDATE paginas SET titulo = ?, icono = ?, contenido = ?, resumen_texto = ?, actualizado_por = ?, version = version + 1, actualizado_en = NOW(6) WHERE id = ?',\r
                [$titulo, $icono, $contenido, $resumen, $u['id'], $id]);\r
        });\r
        Http::json(self::armarDetalle(Db::una('SELECT * FROM paginas WHERE id = ?', [$id]), true));\r
    }\r
\r
    /** Borrado lógico. Autor o ADMIN (las privadas, solo su dueño). */\r
    public static function eliminar($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        Db::transaccion(function () use ($id, $u) {\r
            $pag = self::visible($id, $u);\r
            $esDueno = (int) $pag['propietario_id'] === (int) $u['id'];\r
            if (!$esDueno && !(Auth::esAdmin($u) && $pag['ambito'] !== 'PRIVADA')) {\r
                throw NegocioException::prohibido('Solo el autor o un administrador puede eliminar la página');\r
            }\r
            Db::ejecutar('UPDATE paginas SET eliminado_en = NOW(6) WHERE id = ?', [$id]);\r
            if ($pag['ambito'] === 'RQ') {\r
                $rq = Rqs::activo((int) $pag['rq_id']);\r
                if ($rq) Notificador::cambio($rq, 'NOTA', $u['nombre'] . ' eliminó la nota «' . $pag['titulo'] . '» de ' . $rq['codigo'], $u, false);\r
            }\r
        });\r
        Http::sinContenido();\r
    }\r
\r
    // ------------------------------------------------------------------ helpers\r
\r
    private static function json($contenido)\r
    {\r
        return $contenido === null ? null : json_encode($contenido, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);\r
    }\r
\r
    /** Carga la página aplicando la visibilidad; si no la puede ver responde "no encontrada" (no revela que existe). */\r
    private static function visible($id, array $u)\r
    {\r
        $pag = Db::una('SELECT * FROM paginas WHERE id = ? AND eliminado_en IS NULL', [$id]);\r
        if (!$pag) throw NegocioException::noEncontrado('Página', $id);\r
        $ok = false;\r
        if ($pag['ambito'] === 'COMPARTIDA') $ok = true;\r
        elseif ($pag['ambito'] === 'PRIVADA') $ok = (int) $pag['propietario_id'] === (int) $u['id'];\r
        elseif ($pag['ambito'] === 'RQ') $ok = Rqs::activo((int) $pag['rq_id']) !== null;\r
        if (!$ok) throw NegocioException::noEncontrado('Página', $id);\r
        return $pag;\r
    }\r
\r
    private static function puedeEditar(array $pag, array $u)\r
    {\r
        return $pag['ambito'] === 'PRIVADA' ? (int) $pag['propietario_id'] === (int) $u['id'] : count($u['roles']) > 0;\r
    }\r
\r
    private static function tituloLimpio($t)\r
    {\r
        $limpio = $t === null ? '' : trim((string) $t);\r
        if ($limpio === '') return 'Sin título';\r
        return mb_strlen($limpio) > 200 ? mb_substr($limpio, 0, 200) : $limpio;\r
    }\r
\r
    /** Icono Material ("mi:clave[:#color]") o, por compatibilidad con páginas antiguas, un emoji corto. Otra cosa se descarta. */\r
    private static function iconoLimpio($i)\r
    {\r
        if ($i === null || !is_string($i) || trim($i) === '') return null;\r
        $limpio = trim($i);\r
        if (preg_match('/^mi:[a-z0-9-]{1,30}(:#[0-9A-Fa-f]{6})?$/', $limpio)) return $limpio;\r
        $emoji = strpos($limpio, 'mi:') !== 0 && mb_strlen($limpio) <= 4;\r
        return $emoji ? $limpio : null;\r
    }\r
\r
    private static function resumenes(array $filas)\r
    {\r
        if (!$filas) return [];\r
        $rqIds = array_values(array_unique(array_filter(array_map(function ($f) { return $f['rq_id'] === null ? null : (int) $f['rq_id']; }, $filas))));\r
        $codigos = [];\r
        if ($rqIds) foreach (Db::todas('SELECT id, codigo FROM requerimientos WHERE id IN (' . Db::marcas($rqIds) . ')', $rqIds) as $r) $codigos[(int) $r['id']] = $r['codigo'];\r
        $uids = array_values(array_unique(array_map('intval', array_column($filas, 'propietario_id'))));\r
        $autores = [];\r
        foreach (Db::todas('SELECT id, nombre FROM usuarios WHERE id IN (' . Db::marcas($uids) . ')', $uids) as $r) $autores[(int) $r['id']] = $r['nombre'];\r
\r
        $res = [];\r
        foreach ($filas as $f) {\r
            $res[] = [\r
                'id' => (int) $f['id'], 'titulo' => $f['titulo'], 'icono' => $f['icono'], 'ambito' => $f['ambito'],\r
                'rqId' => $f['rq_id'] === null ? null : (int) $f['rq_id'],\r
                'rqCodigo' => $f['rq_id'] === null ? null : ($codigos[(int) $f['rq_id']] ?? null),\r
                'extracto' => $f['resumen_texto'],\r
                'autor' => $autores[(int) $f['propietario_id']] ?? '?', 'autorId' => (int) $f['propietario_id'],\r
                'actualizadoEn' => Util::iso($f['actualizado_en']),\r
            ];\r
        }\r
        return $res;\r
    }\r
\r
    private static function armarDetalle(array $pag, $puedeEditar)\r
    {\r
        return [\r
            'pagina' => self::resumenes([$pag])[0],\r
            'contenido' => $pag['contenido'] !== null ? json_decode($pag['contenido']) : null,\r
            'version' => (int) $pag['version'],\r
            'puedeEditar' => (bool) $puedeEditar,\r
        ];\r
    }\r
}\r
`,Permisos_default=`<?php\r
\r
/**\r
 * Quién puede hacer qué con un RQ. Una sola fuente de verdad (el frontend tiene su espejo en ui/permisos.ts).\r
 *\r
 *  - ADMIN / COORDINADOR ("gestores"): ven y atienden todos los RQs; solo ellos asignan responsables y fijan las fechas de inicio y fin.\r
 *  - ANALISTA y COMERCIAL ("autores"): suben RQs y pueden editar los SUYOS mientras estén en el estado inicial (Pendiente); después, solo ver y comentar.\r
 *    El comercial es quien manda hacer los RQs: mismos permisos que el analista, no asigna.\r
 *  - DESARROLLADOR: ve todos los RQs, pero solo "atiende" (estado, checklist) y edita los que tiene asignados.\r
 *  - Comentar y las notas/documentos están abiertos a todos los roles.\r
 * Una persona puede tener varios roles: los permisos se suman.\r
 */\r
class Permisos\r
{\r
    public static function tiene(array $u, array $roles)\r
    {\r
        return count(array_intersect($roles, $u['roles'])) > 0;\r
    }\r
\r
    /** Analista o comercial: suben RQs y editan los suyos mientras están Pendientes. */\r
    public static function autor(array $u)\r
    {\r
        return self::tiene($u, ['ANALISTA', 'COMERCIAL']);\r
    }\r
\r
    /**\r
     * Adjuntar archivos a un RQ: coordinador, administrador y desarrolladores. Los analistas y el comercial NO: documentan el\r
     * requerimiento en la propia plataforma (Especificación y Notas del RQ, estilo Notion), sin depender de PDF ni Excel.\r
     */\r
    public static function puedeAdjuntar(array $u)\r
    {\r
        return self::tiene($u, ['ADMIN', 'COORDINADOR', 'DESARROLLADOR']);\r
    }\r
\r
    /** Fijar o cambiar la fecha de inicio y de fin: solo el coordinador (que las acuerda con el desarrollador) y el administrador. */\r
    public static function puedeFechar(array $u)\r
    {\r
        return self::gestor($u);\r
    }\r
\r
    /** Administrador o coordinador: gestionan todo. */\r
    public static function gestor(array $u)\r
    {\r
        return self::tiene($u, ['ADMIN', 'COORDINADOR']);\r
    }\r
\r
    public static function esResponsable($rqId, array $u)\r
    {\r
        return Db::una('SELECT 1 FROM rq_responsables WHERE rq_id = ? AND usuario_id = ? LIMIT 1', [$rqId, $u['id']]) !== null;\r
    }\r
\r
    /** Editar los datos del RQ, su especificación, portada, imágenes y adjuntos. $rq = fila de Rqs::SELECT. */\r
    public static function puedeEditar(array $rq, array $u)\r
    {\r
        if (self::gestor($u)) return true;\r
        if (self::autor($u) && (int) $rq['creado_por'] === (int) $u['id'] && Util::bool($rq['e_es_inicial'])) return true;\r
        return self::tiene($u, ['DESARROLLADOR']) && self::esResponsable($rq['id'], $u);\r
    }\r
\r
    public static function exigirEditar(array $rq, array $u)\r
    {\r
        if (self::puedeEditar($rq, $u)) return;\r
        if (self::autor($u) && (int) $rq['creado_por'] === (int) $u['id']) {\r
            throw NegocioException::prohibido('Solo puedes editar tus RQs mientras estén en estado ' . self::nombreEstadoInicial() . '. Después, coméntalos.');\r
        }\r
        if (self::autor($u)) throw NegocioException::prohibido('Solo puedes editar los RQs que tú subiste');\r
        if (self::tiene($u, ['DESARROLLADOR'])) throw NegocioException::prohibido('Este RQ no está asignado a ti');\r
        throw NegocioException::prohibido('No tienes permiso para modificar este RQ');\r
    }\r
\r
    /** Atender el RQ: cambiar su estado y llevar su checklist. */\r
    public static function puedeAtender(array $rq, array $u)\r
    {\r
        return self::gestor($u) || (self::tiene($u, ['DESARROLLADOR']) && self::esResponsable($rq['id'], $u));\r
    }\r
\r
    public static function exigirAtender(array $rq, array $u)\r
    {\r
        if (self::puedeAtender($rq, $u)) return;\r
        if (self::tiene($u, ['DESARROLLADOR'])) throw NegocioException::prohibido('Este RQ no está asignado a ti: solo el coordinador o los desarrolladores asignados pueden atenderlo');\r
        throw NegocioException::prohibido('Solo el coordinador y los desarrolladores asignados atienden los RQs');\r
    }\r
\r
    private static function nombreEstadoInicial()\r
    {\r
        return Flujo::estadoInicial()['nombre'];\r
    }\r
}\r
`,Presencia_default=`<?php\r
\r
/**\r
 * Presencia: quién está en la plataforma, en qué pantalla, y dónde tiene el cursor en el Kanban.\r
 *\r
 * Un hosting PHP no sostiene conexiones permanentes (WebSockets), así que cada navegador envía su estado y recibe el de los demás\r
 * en la misma petición, cada ~1-8 s según haya o no más gente en su pantalla.\r
 *\r
 * El estado vive en la tabla \`presencia\` (una fila por persona, se crea sola la primera vez). Antes era un archivo en la carpeta\r
 * temporal, pero un App Service con más de una instancia (o un /tmp que no se comparte entre procesos) hace que cada persona\r
 * escriba en un sitio distinto y nadie vea a nadie. La base de datos la ven todas las instancias. Con PRESENCIA=false se apaga.\r
 */\r
class Presencia\r
{\r
    const TTL = 20;      // segundos que cuenta una presencia sin renovarse\r
    const BORRAR = 300;  // segundos tras los que se elimina la fila\r
    const MAX = 60;\r
    private static $VISTAS = ['rqs:tabla', 'rqs:kanban', 'rqs:calendario', 'rqs:cronograma', 'docs', 'admin', 'otra'];\r
\r
    private static function numero($v)\r
    {\r
        return (is_int($v) || is_float($v)) && is_finite((float) $v) ? max(-100000.0, min(100000.0, (float) $v)) : null;\r
    }\r
\r
    /** Crea la tabla si aún no existe (el usuario de la base ya puede crear tablas: así no hace falta otra migración a mano). */\r
    public static function crearTabla()\r
    {\r
        Db::ejecutar('CREATE TABLE IF NOT EXISTS presencia (\r
            usuario_id BIGINT NOT NULL PRIMARY KEY,\r
            nombre VARCHAR(80) NOT NULL,\r
            vista VARCHAR(20) NOT NULL,\r
            x DOUBLE NULL,\r
            y DOUBLE NULL,\r
            arrastrando VARCHAR(12) NULL,\r
            actualizado DATETIME(3) NOT NULL,\r
            INDEX ix_presencia_actualizado (actualizado)\r
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');\r
    }\r
\r
    /** Ejecuta $fn; si la tabla no existe todavía, la crea y reintenta una vez. */\r
    private static function conTabla(callable $fn)\r
    {\r
        try {\r
            return $fn();\r
        } catch (PDOException $e) {\r
            if ((int) ($e->errorInfo[1] ?? 0) !== 1146) throw $e;\r
            self::crearTabla();\r
            return $fn();\r
        }\r
    }\r
\r
    public static function actualizar($p, $u)\r
    {\r
        $yo = Auth::ligera();\r
        if ($yo === null) Http::sinContenido(401);\r
        if (!Config::bool('PRESENCIA', true)) Http::json(['activo' => false, 'presentes' => []]);\r
\r
        $b = Http::cuerpo();\r
        $id = (int) $yo['id'];\r
        if (($b->vista ?? null) === 'fuera') { // el navegador avisa que se va (cerrar sesión)\r
            self::conTabla(function () use ($id) { Db::ejecutar('DELETE FROM presencia WHERE usuario_id = ?', [$id]); });\r
            Http::json(['activo' => true, 'presentes' => []]);\r
        }\r
\r
        $vista = in_array($b->vista ?? null, self::$VISTAS, true) ? $b->vista : 'otra';\r
        // El cursor se conserva (COALESCE) si esta petición no trae uno nuevo.\r
        $x = $y = null;\r
        if (isset($b->cursor) && is_object($b->cursor)) {\r
            $nx = self::numero($b->cursor->x ?? null);\r
            $ny = self::numero($b->cursor->y ?? null);\r
            if ($nx !== null && $ny !== null) { $x = $nx; $y = $ny; }\r
        }\r
        $arrastrando = isset($b->arrastrando) && is_string($b->arrastrando) && preg_match('/^RQEC\\d{7}$/', $b->arrastrando) ? $b->arrastrando : null;\r
        $nombre = mb_substr((string) $yo['nombre'], 0, 80);\r
\r
        $otros = self::conTabla(function () use ($id, $nombre, $vista, $x, $y, $arrastrando) {\r
            Db::ejecutar(\r
                'INSERT INTO presencia (usuario_id, nombre, vista, x, y, arrastrando, actualizado) VALUES (?, ?, ?, ?, ?, ?, NOW(3))\r
                 ON DUPLICATE KEY UPDATE nombre = VALUES(nombre), vista = VALUES(vista), x = COALESCE(?, x), y = COALESCE(?, y),\r
                 arrastrando = VALUES(arrastrando), actualizado = NOW(3)',\r
                [$id, $nombre, $vista, $x, $y, $arrastrando, $x, $y]\r
            );\r
            if (mt_rand(1, 40) === 1) Db::ejecutar('DELETE FROM presencia WHERE actualizado < NOW(3) - INTERVAL ' . self::BORRAR . ' SECOND');\r
            return Db::todas(\r
                'SELECT usuario_id, nombre, vista, x, y, arrastrando, TIMESTAMPDIFF(MICROSECOND, actualizado, NOW(3)) / 1000000 AS edad\r
                 FROM presencia WHERE usuario_id <> ? AND actualizado > NOW(3) - INTERVAL ' . self::TTL . ' SECOND ORDER BY usuario_id LIMIT ' . self::MAX,\r
                [$id]\r
            );\r
        });\r
\r
        $res = [];\r
        foreach ($otros as $d) {\r
            $res[] = ['usuarioId' => (int) $d['usuario_id'], 'nombre' => $d['nombre'], 'vista' => $d['vista'],\r
                'x' => $d['x'] !== null ? (float) $d['x'] : null, 'y' => $d['y'] !== null ? (float) $d['y'] : null,\r
                'arrastrando' => $d['arrastrando'], 'edad' => round((float) $d['edad'], 1)];\r
        }\r
        Http::json(['activo' => true, 'presentes' => $res]);\r
    }\r
}\r
`,Router_default=`<?php\r
\r
/** Enrutador mínimo: patrón + método → manejador. */\r
class Router\r
{\r
    private $rutas = [];\r
\r
    /**\r
     * @param string        $patron   p. ej. /api/rqs/{id} ({id} y {rqId} son numéricos; {clave} acepta cualquier texto sin "/")\r
     * @param callable      $manejador function(array $parametros, ?array $usuario)\r
     * @param bool          $publico  true = no exige sesión\r
     * @param string[]|null $roles    roles permitidos (cualquiera de ellos); null = cualquier usuario autenticado\r
     */\r
    public function agregar($metodo, $patron, $manejador, $publico = false, $roles = null)\r
    {\r
        $regex = preg_replace_callback('/\\{(\\w+)\\}/', function ($m) {\r
            $esId = $m[1] === 'id' || substr($m[1], -2) === 'Id';\r
            return '(?P<' . $m[1] . '>' . ($esId ? '\\d+' : '[^/]+') . ')';\r
        }, $patron);\r
        $this->rutas[] = ['metodo' => $metodo, 'regex' => '#^' . $regex . '$#', 'manejador' => $manejador, 'publico' => $publico, 'roles' => $roles];\r
    }\r
\r
    public function get($patron, $m, $publico = false, $roles = null) { $this->agregar('GET', $patron, $m, $publico, $roles); }\r
    public function post($patron, $m, $publico = false, $roles = null) { $this->agregar('POST', $patron, $m, $publico, $roles); }\r
    public function put($patron, $m, $publico = false, $roles = null) { $this->agregar('PUT', $patron, $m, $publico, $roles); }\r
    public function delete($patron, $m, $publico = false, $roles = null) { $this->agregar('DELETE', $patron, $m, $publico, $roles); }\r
\r
    public function despachar($metodo, $ruta)\r
    {\r
        $existeRuta = false;\r
        foreach ($this->rutas as $r) {\r
            if (!preg_match($r['regex'], $ruta, $m)) continue;\r
            $existeRuta = true;\r
            if ($r['metodo'] !== $metodo) continue;\r
            $params = [];\r
            foreach ($m as $k => $v) if (!is_int($k)) $params[$k] = $v;\r
            $usuario = null;\r
            if (!$r['publico']) $usuario = $r['roles'] ? Auth::exigirRol($r['roles']) : Auth::requerir();\r
            else $usuario = null; // las rutas públicas no consultan la base para identificar (la presencia usa Auth::ligera)\r
            call_user_func($r['manejador'], $params, $usuario);\r
            return;\r
        }\r
        if ($existeRuta) throw new NegocioException(405, 'METODO_NO_PERMITIDO', 'Método no permitido');\r
        throw new NegocioException(404, 'NO_ENCONTRADO', 'Ruta no encontrada');\r
    }\r
}\r
`,RqExtras_default=`<?php\r
\r
/** Comentarios y checklist de un RQ. */\r
class RqExtras\r
{\r
    // ---------------------------------------------------------------- comentarios\r
\r
    private static function dtoComentario(array $c, $nombre)\r
    {\r
        return ['id' => (int) $c['id'], 'usuarioId' => (int) $c['usuario_id'], 'usuario' => $nombre, 'texto' => $c['texto'], 'creadoEn' => Util::iso($c['creado_en'])];\r
    }\r
\r
    public static function comentarios($p, $u)\r
    {\r
        $rqId = (int) $p['rqId'];\r
        Rqs::cargar($rqId);\r
        $filas = Db::todas(\r
            'SELECT c.*, u.nombre AS autor FROM rq_comentarios c LEFT JOIN usuarios u ON u.id = c.usuario_id WHERE c.rq_id = ? AND c.eliminado_en IS NULL ORDER BY c.creado_en ASC, c.id ASC',\r
            [$rqId]\r
        );\r
        Http::json(array_map(function ($c) { return self::dtoComentario($c, $c['autor'] ?? '?'); }, $filas));\r
    }\r
\r
    public static function comentar($p, $u)\r
    {\r
        $rqId = (int) $p['rqId'];\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('texto', true, 2000)->ok();\r
        $dto = Db::transaccion(function () use ($rqId, $b, $u) {\r
            $rq = Rqs::cargar($rqId);\r
            $id = Db::insertar('INSERT INTO rq_comentarios (rq_id, usuario_id, texto) VALUES (?, ?, ?)', [$rqId, $u['id'], trim($b->texto)]);\r
            Notificador::cambio($rq, 'COMENTARIO', $u['nombre'] . ' comentó en ' . $rq['codigo'], $u, true);\r
            return self::dtoComentario(Db::una('SELECT * FROM rq_comentarios WHERE id = ?', [$id]), $u['nombre']);\r
        });\r
        Http::json($dto, 201);\r
    }\r
\r
    public static function borrarComentario($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        $c = Db::una('SELECT * FROM rq_comentarios WHERE id = ? AND eliminado_en IS NULL', [$id]);\r
        if (!$c) throw NegocioException::noEncontrado('Comentario', $id);\r
        if (!Auth::esAdmin($u) && (int) $c['usuario_id'] !== (int) $u['id']) {\r
            throw NegocioException::prohibido('Solo el autor o un administrador puede borrar el comentario');\r
        }\r
        Db::ejecutar('UPDATE rq_comentarios SET eliminado_en = NOW(6) WHERE id = ?', [$id]);\r
        Http::sinContenido();\r
    }\r
\r
    // ------------------------------------------------------------------ checklist\r
\r
    private static function dtoItem(array $i)\r
    {\r
        return ['id' => (int) $i['id'], 'texto' => $i['texto'], 'hecho' => Util::bool($i['hecho']), 'orden' => (int) $i['orden'],\r
            'responsableId' => isset($i['responsable_id']) ? (int) $i['responsable_id'] : null]; // la columna existe tras la migración V13\r
    }\r
\r
    public static function checklist($p, $u)\r
    {\r
        $rqId = (int) $p['rqId'];\r
        Rqs::cargar($rqId);\r
        Http::json(array_map([self::class, 'dtoItem'], Db::todas('SELECT * FROM rq_checklist WHERE rq_id = ? ORDER BY orden ASC, id ASC', [$rqId])));\r
    }\r
\r
    public static function agregarItem($p, $u)\r
    {\r
        $rqId = (int) $p['rqId'];\r
        Permisos::exigirAtender(Rqs::cargar($rqId), $u);\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('texto', true, 2000)->ok();\r
        $texto = trim($b->texto);\r
        if (mb_strlen($texto) > 255) throw NegocioException::invalido('TEXTO_LARGO', 'El texto del ítem no puede superar 255 caracteres');\r
        $orden = (int) Db::valor('SELECT COALESCE(MAX(orden), 0) FROM rq_checklist WHERE rq_id = ?', [$rqId]) + 1;\r
        $id = Db::insertar('INSERT INTO rq_checklist (rq_id, texto, orden) VALUES (?, ?, ?)', [$rqId, $texto, $orden]);\r
        if (isset($b->responsableId) && $b->responsableId !== null) self::asignar($id, $rqId, $b->responsableId, $u);\r
        Http::json(self::dtoItem(Db::una('SELECT * FROM rq_checklist WHERE id = ?', [$id])), 201);\r
    }\r
\r
    /** Marcar/desmarcar lo puede hacer cualquier rol (QA valida); cambiar el texto, solo quien edita. */\r
    public static function actualizarItem($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('texto', false, 255)->ok();\r
        $dto = Db::transaccion(function () use ($id, $b, $u) {\r
            $item = Db::una('SELECT * FROM rq_checklist WHERE id = ? FOR UPDATE', [$id]);\r
            if (!$item) throw NegocioException::noEncontrado('Ítem', $id);\r
            $hecho = array_key_exists('hecho', (array) $b) && $b->hecho !== null ? (bool) $b->hecho : null;\r
            $cambiaHecho = $hecho !== null && $hecho !== Util::bool($item['hecho']);\r
            $texto = $item['texto'];\r
            Permisos::exigirAtender(Rqs::cargar((int) $item['rq_id']), $u);\r
            if (isset($b->texto)) {\r
                if (trim($b->texto) === '') throw NegocioException::invalido('TEXTO_REQUERIDO', 'El texto del ítem es obligatorio');\r
                $texto = trim($b->texto);\r
            }\r
            $completadoPor = $item['completado_por'];\r
            if ($cambiaHecho) $completadoPor = $hecho ? $u['id'] : null;\r
            // asignar el punto a una persona (null = sin asignar)\r
            if (array_key_exists('responsableId', (array) $b)) self::asignar($id, (int) $item['rq_id'], $b->responsableId, $u);\r
            Db::ejecutar('UPDATE rq_checklist SET texto = ?, hecho = ?, completado_por = ? WHERE id = ?',\r
                [$texto, $cambiaHecho ? ($hecho ? 1 : 0) : (int) $item['hecho'], $completadoPor, $id]);\r
            if ($cambiaHecho) { // solo refresco en vivo (sin notificación): es un cambio menor y frecuente\r
                $rq = Rqs::activo((int) $item['rq_id']);\r
                if ($rq) Notificador::cambio($rq, 'CHECKLIST', $u['nombre'] . ' actualizó el checklist de ' . $rq['codigo'], $u, false);\r
            }\r
            return self::dtoItem(Db::una('SELECT * FROM rq_checklist WHERE id = ?', [$id]));\r
        });\r
        Http::json($dto);\r
    }\r
\r
    /**\r
     * Asigna un punto del checklist a una persona: cualquier desarrollador activo (también el coordinador o el administrador), no solo los\r
     * responsables del RQ. Así un RQ largo se reparte entre varias personas.\r
     * La persona recibe un aviso en la campana (salvo que se lo asigne ella misma).\r
     */\r
    private static function asignar($itemId, $rqId, $responsableId, array $u)\r
    {\r
        if ($responsableId !== null && !is_int($responsableId) && !(is_string($responsableId) && ctype_digit($responsableId))) {\r
            throw NegocioException::validacion(['responsableId' => 'valor no válido']);\r
        }\r
        $nuevo = $responsableId === null ? null : (int) $responsableId;\r
        if ($nuevo !== null && !Db::una(\r
            "SELECT 1 FROM usuarios u JOIN usuario_roles ur ON ur.usuario_id = u.id JOIN roles r ON r.id = ur.rol_id\r
             WHERE u.id = ? AND u.activo = 1 AND r.codigo IN ('DESARROLLADOR', 'COORDINADOR', 'ADMIN') LIMIT 1", [$nuevo])) {\r
            throw NegocioException::invalido('RESPONSABLE_INVALIDO', 'Solo se puede asignar a un desarrollador (o al coordinador o administrador) activo');\r
        }\r
        try {\r
            $antes = Db::valor('SELECT responsable_id FROM rq_checklist WHERE id = ?', [$itemId]);\r
            if ($antes !== null && (int) $antes === $nuevo) return;\r
            if ($antes === null && $nuevo === null) return;\r
            Db::ejecutar('UPDATE rq_checklist SET responsable_id = ? WHERE id = ?', [$nuevo, $itemId]);\r
        } catch (PDOException $e) {\r
            if ((int) ($e->errorInfo[1] ?? 0) === 1054) throw new NegocioException(503, 'MIGRACION_PENDIENTE', 'Falta ejecutar la migración V13 (puntos del checklist con responsable) en la base de datos.');\r
            throw $e;\r
        }\r
        if ($nuevo !== null && $nuevo !== (int) $u['id']) {\r
            $rq = Rqs::activo($rqId);\r
            if ($rq) {\r
                $texto = Db::valor('SELECT texto FROM rq_checklist WHERE id = ?', [$itemId]);\r
                Notificador::avisar($rq, 'CHECKLIST_ASIGNADO', $u['nombre'] . ' te asignó un punto de ' . $rq['codigo'] . ': «' . Util::recortar((string) $texto, 120) . '»', $u, [$nuevo]);\r
            }\r
        }\r
    }\r
\r
    public static function borrarItem($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        $item = Db::una('SELECT rq_id FROM rq_checklist WHERE id = ?', [$id]);\r
        if (!$item) throw NegocioException::noEncontrado('Ítem', $id);\r
        Permisos::exigirAtender(Rqs::cargar((int) $item['rq_id']), $u);\r
        Db::ejecutar('DELETE FROM rq_checklist WHERE id = ?', [$id]);\r
        Http::sinContenido();\r
    }\r
}\r
`,Rqs_default=`<?php\r
\r
/** Núcleo del producto: requerimientos (RQ). Lectura con filtros, escritura con bloqueo de fila, flujo de estados. */\r
class Rqs\r
{\r
    const CONTADOR = 'RQ';\r
    const MAX_TABLERO_POR_COLUMNA = 100;\r
    const MAX_CALENDARIO = 500;\r
    const MAX_SIN_FECHA = 100;\r
    const TAMANO_MAXIMO = 200;\r
    const LARGO_EXTRACTO = 240;\r
    const ESC = "ESCAPE '\\\\\\\\'"; // en SQL: ESCAPE '\\\\'\r
\r
    private static $ORDENABLES = [\r
        'codigo' => 'r.codigo', 'titulo' => 'r.titulo', 'cliente' => 'c.nombre', 'estado' => 'e.orden',\r
        'fechaInicio' => 'r.fecha_inicio', 'fechaFin' => 'r.fecha_fin', 'creadoEn' => 'r.creado_en', 'actualizadoEn' => 'r.actualizado_en',\r
    ];\r
\r
    const SELECT = 'SELECT r.id, r.codigo, r.titulo, r.cliente_id, c.nombre AS cliente_nombre, r.fecha_inicio, r.fecha_fin,\r
            r.estado_actual_id, e.id AS e_id, e.codigo AS e_codigo, e.nombre AS e_nombre, e.orden AS e_orden, e.color AS e_color,\r
            e.es_inicial AS e_es_inicial, e.es_final AS e_es_final,\r
            r.portada_url, r.portada_color, r.version, r.creado_en, r.actualizado_en, r.terminado_en, r.creado_por, r.eliminado_en\r
        FROM requerimientos r JOIN estados e ON e.id = r.estado_actual_id LEFT JOIN clientes c ON c.id = r.cliente_id';\r
\r
    // ------------------------------------------------------------------ carga\r
\r
    /** RQ no eliminado (con cliente y estado) o null. */\r
    public static function activo($id)\r
    {\r
        return Db::una(self::SELECT . ' WHERE r.id = ? AND r.eliminado_en IS NULL', [$id]);\r
    }\r
\r
    public static function cargar($id)\r
    {\r
        $rq = self::activo($id);\r
        if (!$rq) throw NegocioException::noEncontrado('Requerimiento', $id);\r
        return $rq;\r
    }\r
\r
    /**\r
     * Bloquea la fila (SELECT … FOR UPDATE) al empezar una modificación: dos cambios simultáneos al mismo RQ se atienden de\r
     * a uno y el segundo recibe un 409 por versión desfasada. Debe llamarse dentro de una transacción.\r
     */\r
    public static function cargarParaEscribir($id)\r
    {\r
        if (!Db::una('SELECT id FROM requerimientos WHERE id = ? AND eliminado_en IS NULL FOR UPDATE', [$id])) {\r
            throw NegocioException::noEncontrado('Requerimiento', $id);\r
        }\r
        return self::cargar($id);\r
    }\r
\r
    // ------------------------------------------------------------- filtros\r
\r
    private static function filtros(array $f, array &$params)\r
    {\r
        $w = ['r.eliminado_en IS NULL'];\r
        if (!empty($f['q'])) {\r
            $like = Util::like($f['q']);\r
            $w[] = '(LOWER(r.codigo) LIKE ? ' . self::ESC . ' OR LOWER(r.titulo) LIKE ? ' . self::ESC . ')';\r
            array_push($params, $like, $like);\r
        }\r
        if (!empty($f['clienteIds'])) {\r
            $w[] = 'r.cliente_id IN (' . Db::marcas($f['clienteIds']) . ')';\r
            $params = array_merge($params, $f['clienteIds']);\r
        }\r
        if (!empty($f['herramientaIds'])) {\r
            $w[] = 'EXISTS (SELECT 1 FROM rq_herramientas rh WHERE rh.rq_id = r.id AND rh.herramienta_id IN (' . Db::marcas($f['herramientaIds']) . '))';\r
            $params = array_merge($params, $f['herramientaIds']);\r
        }\r
        if (!empty($f['estadoIds'])) {\r
            $w[] = 'r.estado_actual_id IN (' . Db::marcas($f['estadoIds']) . ')';\r
            $params = array_merge($params, $f['estadoIds']);\r
        }\r
        if (!empty($f['desde'])) { $w[] = 'r.fecha_inicio >= ?'; $params[] = $f['desde']; }\r
        if (!empty($f['hasta'])) { $w[] = 'r.fecha_inicio <= ?'; $params[] = $f['hasta']; }\r
        if (!empty($f['sinFecha'])) $w[] = 'r.fecha_inicio IS NULL';\r
        if (!empty($f['ventanaDesde']) && !empty($f['ventanaHasta'])) {\r
            // Período [inicio, fin] que toca la ventana. Sin fin = en curso: llega hasta hoy.\r
            $w[] = 'r.fecha_inicio IS NOT NULL';\r
            $w[] = 'r.fecha_inicio <= ?';\r
            $params[] = $f['ventanaHasta'];\r
            $hoyEnVentana = Util::hoy() >= $f['ventanaDesde'];\r
            if ($hoyEnVentana) {\r
                $w[] = '(r.fecha_fin >= ? OR r.fecha_fin IS NULL)';\r
                $params[] = $f['ventanaDesde'];\r
            } else {\r
                $w[] = '(r.fecha_fin >= ? OR (r.fecha_fin IS NULL AND r.fecha_inicio >= ?))';\r
                array_push($params, $f['ventanaDesde'], $f['ventanaDesde']);\r
            }\r
        }\r
        if (!empty($f['responsableId'])) {\r
            $w[] = 'EXISTS (SELECT 1 FROM rq_responsables rr WHERE rr.rq_id = r.id AND rr.usuario_id = ?)';\r
            $params[] = (int) $f['responsableId'];\r
        }\r
        return implode(' AND ', $w);\r
    }\r
\r
    /** Filtros desde la URL. */\r
    private static function filtrosDeUrl($conEstados = true, $conFechas = true)\r
    {\r
        $f = [\r
            'q' => Http::consulta('q'),\r
            'clienteIds' => Http::consultaEnteros('clienteId'),\r
            'herramientaIds' => Http::consultaEnteros('herramientaId'),\r
            'estadoIds' => $conEstados ? Http::consultaEnteros('estadoId') : [],\r
            'responsableId' => ($v = Http::consulta('responsableId')) !== null && is_numeric($v) ? (int) $v : null,\r
        ];\r
        if ($conFechas) {\r
            $f['desde'] = Util::fecha(Http::consulta('desde'), 'desde');\r
            $f['hasta'] = Util::fecha(Http::consulta('hasta'), 'hasta');\r
        }\r
        return $f;\r
    }\r
\r
    // ------------------------------------------------------------- lectura\r
\r
    public static function listar($p, $u)\r
    {\r
        $f = self::filtrosDeUrl();\r
        $pagina = max((int) Http::consulta('pagina', 0), 0);\r
        $tamano = min(max((int) Http::consulta('tamano', 50), 1), self::TAMANO_MAXIMO);\r
        $orden = self::$ORDENABLES[Http::consulta('orden', 'actualizadoEn')] ?? 'r.actualizado_en';\r
        $dir = strtolower((string) Http::consulta('dir', 'desc')) === 'asc' ? 'ASC' : 'DESC';\r
\r
        $params = [];\r
        $where = self::filtros($f, $params);\r
        $total = (int) Db::valor("SELECT COUNT(*) FROM requerimientos r WHERE $where", $params);\r
        $filas = Db::todas(self::SELECT . " WHERE $where ORDER BY $orden $dir, r.id DESC LIMIT $tamano OFFSET " . ($pagina * $tamano), $params);\r
        Http::json([\r
            'contenido' => self::resumenes($filas),\r
            'pagina' => $pagina,\r
            'tamano' => $tamano,\r
            'totalElementos' => $total,\r
            'totalPaginas' => (int) ceil($total / $tamano),\r
        ]);\r
    }\r
\r
    public static function tablero($p, $u)\r
    {\r
        $f = self::filtrosDeUrl(false, false);\r
        $columnas = [];\r
        foreach (Flujo::estados() as $estado) {\r
            $f['estadoIds'] = [$estado['id']];\r
            $params = [];\r
            $where = self::filtros($f, $params);\r
            $total = (int) Db::valor("SELECT COUNT(*) FROM requerimientos r WHERE $where", $params);\r
            $filas = Db::todas(self::SELECT . " WHERE $where ORDER BY r.actualizado_en DESC, r.id DESC LIMIT " . self::MAX_TABLERO_POR_COLUMNA, $params);\r
            $columnas[] = ['estado' => $estado, 'total' => $total, 'items' => self::resumenes($filas)];\r
        }\r
        Http::json($columnas);\r
    }\r
\r
    /** Calendario y cronograma: RQs cuyo período toca [desde, hasta] + los que aún no tienen fecha. */\r
    public static function calendario($p, $u)\r
    {\r
        $desde = Http::consulta('desde');\r
        $hasta = Http::consulta('hasta');\r
        try {\r
            $desde = Util::fecha($desde, 'desde');\r
            $hasta = Util::fecha($hasta, 'hasta');\r
        } catch (NegocioException $e) {\r
            $desde = $hasta = null;\r
        }\r
        if ($desde === null || $hasta === null || $hasta < $desde) {\r
            throw NegocioException::invalido('VENTANA_INVALIDA', 'El rango de fechas no es válido');\r
        }\r
        if (Util::dias($desde, $hasta) > 400) {\r
            throw NegocioException::invalido('VENTANA_GRANDE', 'El rango no puede superar 400 días');\r
        }\r
        $f = self::filtrosDeUrl(true, false);\r
\r
        $f1 = $f + ['ventanaDesde' => $desde, 'ventanaHasta' => $hasta];\r
        $params = [];\r
        $where = self::filtros($f1, $params);\r
        $totalProg = (int) Db::valor("SELECT COUNT(*) FROM requerimientos r WHERE $where", $params);\r
        $prog = Db::todas(self::SELECT . " WHERE $where ORDER BY r.fecha_inicio ASC, r.id ASC LIMIT " . self::MAX_CALENDARIO, $params);\r
\r
        $f2 = $f + ['sinFecha' => true];\r
        $params2 = [];\r
        $where2 = self::filtros($f2, $params2);\r
        $sin = Db::todas(self::SELECT . " WHERE $where2 ORDER BY r.actualizado_en DESC, r.id DESC LIMIT " . self::MAX_SIN_FECHA, $params2);\r
\r
        Http::json([\r
            'programados' => self::resumenes($prog),\r
            'truncado' => $totalProg > self::MAX_CALENDARIO,\r
            'sinFecha' => self::resumenes($sin),\r
        ]);\r
    }\r
\r
    public static function detalle($p, $u)\r
    {\r
        Http::json(self::armarDetalle(self::cargar((int) $p['id'])));\r
    }\r
\r
    public static function historial($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        self::cargar($id);\r
        $estados = Db::todas('SELECT * FROM rq_historial_estados WHERE rq_id = ? ORDER BY creado_en DESC, id DESC', [$id]);\r
        $cambios = Db::todas('SELECT * FROM rq_historial_cambios WHERE rq_id = ? ORDER BY creado_en DESC, id DESC', [$id]);\r
\r
        $uids = array_values(array_unique(array_merge(array_column($estados, 'usuario_id'), array_column($cambios, 'usuario_id'))));\r
        $nombres = [];\r
        if ($uids) {\r
            foreach (Db::todas('SELECT id, nombre FROM usuarios WHERE id IN (' . Db::marcas($uids) . ')', $uids) as $f) $nombres[(int) $f['id']] = $f['nombre'];\r
        }\r
        $estadoNombres = [];\r
        foreach (Db::todas('SELECT id, nombre FROM estados') as $f) $estadoNombres[(int) $f['id']] = $f['nombre'];\r
\r
        $items = [];\r
        foreach ($estados as $e) {\r
            $items[] = ['tipo' => 'ESTADO', 'fecha' => Util::iso($e['creado_en']), 'usuario' => $nombres[(int) $e['usuario_id']] ?? '?', 'campo' => 'estado',\r
                'anterior' => $e['estado_anterior_id'] === null ? null : ($estadoNombres[(int) $e['estado_anterior_id']] ?? null),\r
                'nuevo' => $estadoNombres[(int) $e['estado_nuevo_id']] ?? null, 'comentario' => $e['comentario']];\r
        }\r
        foreach ($cambios as $c) {\r
            $items[] = ['tipo' => 'CAMBIO', 'fecha' => Util::iso($c['creado_en']), 'usuario' => $nombres[(int) $c['usuario_id']] ?? '?', 'campo' => $c['campo'],\r
                'anterior' => $c['valor_anterior'], 'nuevo' => $c['valor_nuevo'], 'comentario' => null];\r
        }\r
        // Orden estable por fecha descendente (los empates conservan el orden original).\r
        foreach ($items as $i => &$it) $it['_i'] = $i;\r
        unset($it);\r
        usort($items, function ($a, $b) {\r
            return $a['fecha'] === $b['fecha'] ? $a['_i'] <=> $b['_i'] : strcmp($b['fecha'], $a['fecha']);\r
        });\r
        foreach ($items as &$it) unset($it['_i']);\r
        Http::json($items);\r
    }\r
\r
    // ----------------------------------------------------------- escritura\r
\r
    public static function crear($p, $u)\r
    {\r
        $b = Http::cuerpo();\r
        (new Validar($b))\r
            ->patron('codigo', '/^RQEC\\d{7}$/', 'El código debe tener el formato RQEC0000000')\r
            ->texto('titulo', true, 255)->lista('herramientaIds')->lista('responsableIds')->ok();\r
        $inicio = Util::fecha($b->fechaInicio ?? null, 'fechaInicio');\r
        $fin = Util::fecha($b->fechaFin ?? null, 'fechaFin');\r
        // Las fechas las acuerda el coordinador con el desarrollador: quien sube el RQ (analista/comercial) no las fija.\r
        if (!Permisos::puedeFechar($u)) { $inicio = null; $fin = null; }\r
        self::validarFechas($inicio, $fin);\r
\r
        $id = Db::transaccion(function () use ($b, $u, $inicio, $fin) {\r
            $inicial = Flujo::estadoInicial();\r
            $codigo = !empty($b->codigo) ? self::reservarCodigoManual($b->codigo) : self::siguienteCodigo();\r
            $clienteId = self::resolverCliente($b->clienteId ?? null);\r
            $herramientas = self::resolverHerramientas($b->herramientaIds ?? null);\r
\r
            $id = Db::insertar(\r
                'INSERT INTO requerimientos (codigo, titulo, cliente_id, fecha_inicio, fecha_fin, estado_actual_id, creado_por, version) VALUES (?, ?, ?, ?, ?, ?, ?, 0)',\r
                [$codigo, trim($b->titulo), $clienteId, $inicio, $fin, $inicial['id'], $u['id']]\r
            );\r
            foreach ($herramientas as $h) Db::ejecutar('INSERT INTO rq_herramientas (rq_id, herramienta_id) VALUES (?, ?)', [$id, $h['id']]);\r
            Db::ejecutar('INSERT INTO rq_contenidos (rq_id, version) VALUES (?, 0)', [$id]);\r
            self::registrarEstado($id, null, $inicial['id'], $u['id'], 'Creación del RQ');\r
            // Solo el coordinador (o el administrador) asigna responsables; si otro rol los envía, se ignoran.\r
            // Asignar exige fechas y deja el RQ en «Asignado».\r
            $ids = Permisos::gestor($u) ? self::enteros($b->responsableIds ?? []) : [];\r
            if ($ids) self::aplicarAsignacion(self::cargar($id), $ids, $inicio, $fin, $u, false);\r
\r
            $creado = self::cargar($id);\r
            // Los coordinadores reciben el aviso: son quienes lo asignan a un desarrollador.\r
            Notificador::cambio($creado, 'RQ_CREADO', $u['nombre'] . ' creó ' . $creado['codigo'] . ' · ' . $creado['titulo'], $u, true, Usuarios::idsPorRol('COORDINADOR'));\r
            return $id;\r
        });\r
        Http::json(self::armarDetalle(self::cargar($id)), 201);\r
    }\r
\r
    public static function actualizar($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('titulo', true, 255)->lista('herramientaIds')->ok();\r
        $inicio = Util::fecha($b->fechaInicio ?? null, 'fechaInicio');\r
        $fin = Util::fecha($b->fechaFin ?? null, 'fechaFin');\r
\r
        Db::transaccion(function () use ($id, $b, $u, $inicio, $fin) {\r
            $rq = self::cargarParaEscribir($id);\r
            Permisos::exigirEditar($rq, $u);\r
            self::verificarVersion($b->version ?? null, $rq['version']);\r
            self::validarFechas($inicio, $fin);\r
            if (!Permisos::puedeFechar($u) && ($inicio !== $rq['fecha_inicio'] || $fin !== $rq['fecha_fin'])) {\r
                throw NegocioException::prohibido('Solo el coordinador fija las fechas de inicio y de fin');\r
            }\r
            // Un RQ ya asignado no puede quedarse sin fechas.\r
            if (!Util::bool($rq['e_es_inicial']) && (($rq['fecha_inicio'] !== null && $inicio === null) || ($rq['fecha_fin'] !== null && $fin === null))) {\r
                throw NegocioException::invalido('FECHAS_REQUERIDAS', 'Un RQ asignado necesita fecha de inicio y de fin');\r
            }\r
\r
            $clienteId = self::resolverCliente($b->clienteId ?? null);\r
            $herrNuevas = self::resolverHerramientas($b->herramientaIds ?? null);\r
            $herrActuales = self::herramientasDe($id);\r
            $clienteNuevo = $clienteId === null ? null : Db::valor('SELECT nombre FROM clientes WHERE id = ?', [$clienteId]);\r
            $titulo = trim($b->titulo);\r
\r
            $editados = [];\r
            if (self::cambio($id, 'titulo', $rq['titulo'], $titulo, $u['id'])) $editados[] = 'título';\r
            if (self::cambio($id, 'cliente', $rq['cliente_nombre'], $clienteNuevo, $u['id'])) $editados[] = 'cliente';\r
            if (self::cambio($id, 'herramientas', self::nombres($herrActuales), self::nombres($herrNuevas), $u['id'])) $editados[] = 'herramientas';\r
            if (self::cambio($id, 'fechaInicio', $rq['fecha_inicio'], $inicio, $u['id'])) $editados[] = 'fecha de inicio';\r
            if (self::cambio($id, 'fechaFin', $rq['fecha_fin'], $fin, $u['id'])) $editados[] = 'fecha fin';\r
\r
            if ($editados) {\r
                Db::ejecutar(\r
                    'UPDATE requerimientos SET titulo = ?, cliente_id = ?, fecha_inicio = ?, fecha_fin = ?, version = version + 1, actualizado_en = NOW(6) WHERE id = ?',\r
                    [$titulo, $clienteId, $inicio, $fin, $id]\r
                );\r
                if (in_array('herramientas', $editados, true)) {\r
                    Db::ejecutar('DELETE FROM rq_herramientas WHERE rq_id = ?', [$id]);\r
                    foreach ($herrNuevas as $h) Db::ejecutar('INSERT INTO rq_herramientas (rq_id, herramienta_id) VALUES (?, ?)', [$id, $h['id']]);\r
                }\r
                Notificador::cambio($rq, 'RQ_EDITADO', $u['nombre'] . ' editó ' . $rq['codigo'] . ' (' . implode(', ', $editados) . ')', $u, true);\r
            }\r
        });\r
        Http::json(self::armarDetalle(self::cargar($id)));\r
    }\r
\r
    public static function guardarContenido($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        $b = Http::cuerpo();\r
        Db::transaccion(function () use ($id, $b, $u) {\r
            Permisos::exigirEditar(self::cargarParaEscribir($id), $u);\r
            $contenido = $b->contenido ?? null;\r
            $existente = Db::una('SELECT version FROM rq_contenidos WHERE rq_id = ? FOR UPDATE', [$id]);\r
            $json = $contenido === null ? null : json_encode($contenido, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);\r
            $resumen = TextoPlano::extracto($contenido, self::LARGO_EXTRACTO);\r
            if ($existente) {\r
                self::verificarVersion($b->version ?? null, $existente['version']);\r
                Db::ejecutar('UPDATE rq_contenidos SET contenido = ?, resumen_texto = ?, actualizado_por = ?, version = version + 1 WHERE rq_id = ?',\r
                    [$json, $resumen, $u['id'], $id]);\r
            } else {\r
                Db::ejecutar('INSERT INTO rq_contenidos (rq_id, contenido, resumen_texto, actualizado_por, version) VALUES (?, ?, ?, ?, 0)',\r
                    [$id, $json, $resumen, $u['id']]);\r
            }\r
            // el RQ "se movió": sube en el orden por actualización\r
            Db::ejecutar('UPDATE requerimientos SET version = version + 1, actualizado_en = NOW(6) WHERE id = ?', [$id]);\r
        });\r
        Http::json(self::armarDetalle(self::cargar($id)));\r
    }\r
\r
    public static function responsables($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        $b = Http::cuerpo();\r
        (new Validar($b))->lista('usuarioIds', true)->ok();\r
        // Las fechas son opcionales en la petición (si no vienen se conservan las actuales), pero para asignar hacen falta.\r
        $traeInicio = property_exists($b, 'fechaInicio');\r
        $traeFin = property_exists($b, 'fechaFin');\r
        $inicioNuevo = Util::fecha($b->fechaInicio ?? null, 'fechaInicio');\r
        $finNuevo = Util::fecha($b->fechaFin ?? null, 'fechaFin');\r
        Db::transaccion(function () use ($id, $b, $u, $traeInicio, $traeFin, $inicioNuevo, $finNuevo) {\r
            $rq = self::cargarParaEscribir($id);\r
            self::verificarVersion($b->version ?? null, $rq['version']);\r
            $inicio = $traeInicio ? $inicioNuevo : $rq['fecha_inicio'];\r
            $fin = $traeFin ? $finNuevo : $rq['fecha_fin'];\r
            self::aplicarAsignacion($rq, self::enteros($b->usuarioIds), $inicio, $fin, $u, true);\r
        });\r
        Http::json(self::armarDetalle(self::cargar($id)));\r
    }\r
\r
    public static function transicion($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        $b = Http::cuerpo();\r
        (new Validar($b))->requerido('estadoDestinoId')->texto('comentario', false, 500)->ok();\r
        Db::transaccion(function () use ($id, $b, $u) {\r
            $rq = self::cargarParaEscribir($id);\r
            Permisos::exigirAtender($rq, $u); // solo coordinador/administrador o el desarrollador asignado\r
            $origen = Flujo::estado((int) $rq['estado_actual_id']);\r
            $destino = Flujo::estado((int) $b->estadoDestinoId);\r
            Flujo::validarTransicion($origen, $destino, $u['roles']);\r
\r
            // Empezar a trabajar exige que el coordinador ya haya asignado: responsable e inicio/fin.\r
            if (in_array($destino['codigo'], ['ASIGNADO', 'EN_DESARROLLO'], true)) {\r
                $hayResp = Db::una('SELECT 1 FROM rq_responsables WHERE rq_id = ? LIMIT 1', [$id]) !== null;\r
                if (!$hayResp || $rq['fecha_inicio'] === null || $rq['fecha_fin'] === null) {\r
                    throw NegocioException::invalido('SIN_ASIGNAR', 'Para pasar a ' . $destino['nombre'] . ' el RQ necesita responsable y fechas de inicio y fin: usa «Asignar»');\r
                }\r
            }\r
            // fecha_fin es el plazo que fijó el coordinador: no se toca. terminado_en guarda cuándo se confirmó de verdad.\r
            if (Util::bool($destino['es_final'])) {\r
                Db::ejecutar('UPDATE requerimientos SET estado_actual_id = ?, terminado_en = NOW(6), version = version + 1, actualizado_en = NOW(6) WHERE id = ?', [$destino['id'], $id]);\r
            } else {\r
                Db::ejecutar('UPDATE requerimientos SET estado_actual_id = ?, terminado_en = NULL, version = version + 1, actualizado_en = NOW(6) WHERE id = ?', [$destino['id'], $id]);\r
            }\r
            self::registrarEstado($id, $origen['id'], $destino['id'], $u['id'], $b->comentario ?? null);\r
            $comentario = Util::textoONulo($b->comentario ?? null);\r
            $nota = $comentario === null ? '' : ' — «' . $comentario . '»';\r
            if ($destino['codigo'] === 'CALIDAD') {\r
                // Entregado: el coordinador (y el administrador) deben confirmar el cierre.\r
                $gestores = array_merge(Usuarios::idsPorRol('COORDINADOR'), Usuarios::idsPorRol('ADMIN'));\r
                Notificador::cambio($rq, 'RQ_ENTREGADO', $u['nombre'] . ' entregó ' . $rq['codigo'] . ' a Calidad — falta confirmar' . $nota, $u, true, $gestores);\r
            } else {\r
                Notificador::cambio($rq, 'ESTADO', $u['nombre'] . ' movió ' . $rq['codigo'] . ' de ' . $origen['nombre'] . ' a ' . $destino['nombre'] . $nota, $u, true);\r
            }\r
        });\r
        Http::json(self::armarDetalle(self::cargar($id)));\r
    }\r
\r
    /** Portada de la tarjeta (estilo Trello): una imagen subida o un color sólido; ambos nulos = sin portada. */\r
    public static function portada($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        $b = Http::cuerpo();\r
        $url = Util::textoONulo($b->url ?? null);\r
        $color = Util::textoONulo($b->color ?? null);\r
        if ($url !== null && !preg_match('/^\\/api\\/imagenes\\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/', $url)) {\r
            throw NegocioException::invalido('PORTADA_INVALIDA', 'La imagen de portada no es válida');\r
        }\r
        if ($color !== null && !preg_match('/^#[0-9A-Fa-f]{6}$/', $color)) {\r
            throw NegocioException::invalido('PORTADA_INVALIDA', 'El color de portada no es válido');\r
        }\r
        Db::transaccion(function () use ($id, $u, $url, $color) {\r
            $rq = self::cargarParaEscribir($id);\r
            Permisos::exigirEditar($rq, $u);\r
            $colorFinal = $url !== null ? null : $color; // la imagen manda sobre el color\r
            if ($rq['portada_url'] !== $url || $rq['portada_color'] !== $colorFinal) {\r
                Db::ejecutar('UPDATE requerimientos SET portada_url = ?, portada_color = ?, version = version + 1 WHERE id = ?', [$url, $colorFinal, $id]);\r
            }\r
            Notificador::cambio($rq, 'PORTADA', $u['nombre'] . ' cambió la portada de ' . $rq['codigo'], $u, false);\r
        });\r
        Http::json(self::armarDetalle(self::cargar($id)));\r
    }\r
\r
    public static function eliminar($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        Db::transaccion(function () use ($id, $u) {\r
            self::eliminarEnTransaccion($id, $u);\r
        });\r
        Http::sinContenido();\r
    }\r
\r
    /** Borrado lógico; también lo usa la aprobación de una solicitud de eliminación. */\r
    public static function eliminarEnTransaccion($id, array $actor)\r
    {\r
        $rq = self::cargarParaEscribir($id);\r
        Db::ejecutar('UPDATE requerimientos SET eliminado_en = NOW(6), version = version + 1 WHERE id = ?', [$id]);\r
        Db::ejecutar(\r
            "UPDATE solicitudes_eliminacion SET estado = 'APROBADA', resuelto_por = ?, resuelto_en = NOW(6), comentario_admin = 'RQ eliminado por un administrador' WHERE rq_id = ? AND estado = 'PENDIENTE'",\r
            [$actor['id'], $id]\r
        );\r
        Notificador::cambio($rq, 'RQ_ELIMINADO', $actor['nombre'] . ' eliminó ' . $rq['codigo'], $actor, true);\r
    }\r
\r
    // ------------------------------------------------------------- helpers\r
\r
    private static function enteros($lista)\r
    {\r
        $res = [];\r
        foreach ((array) $lista as $v) {\r
            if (is_int($v) || (is_string($v) && ctype_digit($v))) $res[] = (int) $v;\r
            else throw NegocioException::validacion(['ids' => 'valor no válido']);\r
        }\r
        return array_values(array_unique($res));\r
    }\r
\r
    private static function siguienteCodigo()\r
    {\r
        $c = Db::una('SELECT valor FROM contadores WHERE nombre = ? FOR UPDATE', [self::CONTADOR]);\r
        if (!$c) throw new RuntimeException('Falta el contador RQ');\r
        $nuevo = (int) $c['valor'] + 1;\r
        Db::ejecutar('UPDATE contadores SET valor = ? WHERE nombre = ?', [$nuevo, self::CONTADOR]);\r
        return sprintf('RQEC%07d', $nuevo);\r
    }\r
\r
    /** Código dado a mano (migración desde Smartsheet): debe ser único y adelanta el contador si hace falta. */\r
    private static function reservarCodigoManual($codigo)\r
    {\r
        if (Db::una('SELECT id FROM requerimientos WHERE codigo = ?', [$codigo])) {\r
            throw NegocioException::conflicto('CODIGO_DUPLICADO', 'Ya existe el requerimiento ' . $codigo);\r
        }\r
        $c = Db::una('SELECT valor FROM contadores WHERE nombre = ? FOR UPDATE', [self::CONTADOR]);\r
        if (!$c) throw new RuntimeException('Falta el contador RQ');\r
        $numero = (int) substr($codigo, 4);\r
        if ($numero > (int) $c['valor']) Db::ejecutar('UPDATE contadores SET valor = ? WHERE nombre = ?', [$numero, self::CONTADOR]);\r
        return $codigo;\r
    }\r
\r
    private static function validarFechas($inicio, $fin)\r
    {\r
        if ($inicio !== null && $fin !== null && $fin < $inicio) {\r
            throw NegocioException::invalido('FECHAS_INVALIDAS', 'La fecha fin no puede ser anterior a la fecha de inicio');\r
        }\r
    }\r
\r
    private static function verificarVersion($recibida, $actual)\r
    {\r
        if ($recibida !== null && (int) $recibida !== (int) $actual) {\r
            throw NegocioException::conflicto('CONFLICTO_VERSION', 'Alguien más modificó este registro. Recarga e inténtalo de nuevo.');\r
        }\r
    }\r
\r
    private static function resolverCliente($id)\r
    {\r
        if ($id === null) return null;\r
        if (!Db::una('SELECT id FROM clientes WHERE id = ?', [(int) $id])) throw NegocioException::noEncontrado('Cliente', $id);\r
        return (int) $id;\r
    }\r
\r
    /** @return array[] {id, nombre} ordenadas por nombre */\r
    private static function resolverHerramientas($ids)\r
    {\r
        $ids = self::enteros($ids ?? []);\r
        if (!$ids) return [];\r
        $filas = Db::todas('SELECT id, nombre FROM herramientas WHERE id IN (' . Db::marcas($ids) . ') ORDER BY nombre', $ids);\r
        if (count($filas) !== count($ids)) throw NegocioException::invalido('HERRAMIENTA_INVALIDA', 'Alguna de las herramientas no existe');\r
        return $filas;\r
    }\r
\r
    private static function herramientasDe($rqId)\r
    {\r
        return Db::todas('SELECT h.id, h.nombre FROM rq_herramientas rh JOIN herramientas h ON h.id = rh.herramienta_id WHERE rh.rq_id = ? ORDER BY h.nombre', [$rqId]);\r
    }\r
\r
    private static function nombres(array $filas)\r
    {\r
        if (!$filas) return null;\r
        $n = array_column($filas, 'nombre');\r
        sort($n);\r
        return implode(', ', $n);\r
    }\r
\r
    /**\r
     * Asigna responsables y fija inicio/fin en un solo paso, y mueve el RQ entre Pendiente y Asignado:\r
     *  · con responsables → exige inicio y fin, y un RQ Pendiente pasa a «Asignado»;\r
     *  · sin responsables → un RQ «Asignado» vuelve a Pendiente; uno ya en desarrollo (o más allá) no puede quedarse sin responsable.\r
     * Debe llamarse dentro de una transacción con el RQ bloqueado. Si falta la migración V10 (no existe «Asignado»), solo asigna.\r
     */\r
    private static function aplicarAsignacion(array $rq, array $ids, $inicio, $fin, array $u, $notificar)\r
    {\r
        $id = (int) $rq['id'];\r
        $actual = Flujo::estado((int) $rq['estado_actual_id']);\r
        $asignado = Flujo::porCodigo('ASIGNADO');\r
        $pendiente = Flujo::porCodigo('PENDIENTE');\r
        $ids = array_values(array_unique($ids));\r
\r
        if ($asignado) {\r
            if ($ids && ($inicio === null || $fin === null)) {\r
                throw NegocioException::invalido('FECHAS_REQUERIDAS', 'Para asignar hay que indicar la fecha de inicio y la de fin');\r
            }\r
            if (!$ids && in_array($actual['codigo'], ['EN_DESARROLLO', 'CALIDAD', 'TERMINADO'], true)) {\r
                throw NegocioException::invalido('SIN_RESPONSABLE', 'Un RQ en «' . $actual['nombre'] . '» necesita al menos un responsable');\r
            }\r
        }\r
        self::validarFechas($inicio, $fin);\r
\r
        $antes = self::nombresResponsables($id);\r
        $nuevos = self::asignarResponsables($id, $ids);\r
        $despues = self::nombresResponsables($id);\r
        $huboCambio = self::cambio($id, 'responsables', $antes, $despues, $u['id']);\r
        // Las fechas solo se tocan si se asignó a alguien (quitar a todos conserva las fechas).\r
        if ($ids) {\r
            $huboFechas = self::cambio($id, 'fechaInicio', $rq['fecha_inicio'], $inicio, $u['id']);\r
            $huboFechas = self::cambio($id, 'fechaFin', $rq['fecha_fin'], $fin, $u['id']) || $huboFechas;\r
            if ($huboFechas) Db::ejecutar('UPDATE requerimientos SET fecha_inicio = ?, fecha_fin = ? WHERE id = ?', [$inicio, $fin, $id]);\r
        } else {\r
            $huboFechas = false;\r
        }\r
\r
        $nuevoEstado = null;\r
        if ($asignado && $ids && $actual['codigo'] === 'PENDIENTE') $nuevoEstado = $asignado;\r
        elseif ($asignado && $pendiente && !$ids && $actual['codigo'] === 'ASIGNADO') $nuevoEstado = $pendiente;\r
        if ($nuevoEstado) {\r
            Db::ejecutar('UPDATE requerimientos SET estado_actual_id = ? WHERE id = ?', [$nuevoEstado['id'], $id]);\r
            self::registrarEstado($id, $actual['id'], $nuevoEstado['id'], $u['id'], $ids ? 'Asignado por ' . $u['nombre'] : 'Sin responsables');\r
        }\r
        Db::ejecutar('UPDATE requerimientos SET version = version + 1, actualizado_en = NOW(6) WHERE id = ?', [$id]);\r
\r
        if ($notificar && ($huboCambio || $huboFechas || $nuevoEstado)) {\r
            if ($ids) {\r
                $texto = $u['nombre'] . ' asignó ' . $rq['codigo'] . ' a ' . $despues . ' (' . Util::fechaCorta($inicio) . ' al ' . Util::fechaCorta($fin) . ')';\r
            } else {\r
                $texto = $u['nombre'] . ' dejó ' . $rq['codigo'] . ' sin responsables';\r
            }\r
            Notificador::cambio($rq, 'RESPONSABLES', $texto, $u, true, $nuevos);\r
        }\r
        return $nuevos;\r
    }\r
\r
    /** @return int[] ids de los usuarios recién asignados (no estaban antes) */\r
    private static function asignarResponsables($rqId, array $usuarioIds)\r
    {\r
        $usuarioIds = array_values(array_unique($usuarioIds));\r
        if ($usuarioIds) {\r
            $encontrados = Db::todas('SELECT id, activo FROM usuarios WHERE id IN (' . Db::marcas($usuarioIds) . ')', $usuarioIds);\r
            if (count($encontrados) !== count($usuarioIds)) throw NegocioException::invalido('RESPONSABLE_INVALIDO', 'Alguno de los responsables no existe');\r
            foreach ($encontrados as $e) {\r
                if (!Util::bool($e['activo'])) throw NegocioException::invalido('RESPONSABLE_INACTIVO', 'No se puede asignar un usuario desactivado');\r
            }\r
        }\r
        $actuales = array_map('intval', array_column(Db::todas('SELECT usuario_id FROM rq_responsables WHERE rq_id = ?', [$rqId]), 'usuario_id'));\r
        foreach (array_diff($actuales, $usuarioIds) as $sale) {\r
            Db::ejecutar('DELETE FROM rq_responsables WHERE rq_id = ? AND usuario_id = ?', [$rqId, $sale]);\r
        }\r
        $nuevos = array_values(array_diff($usuarioIds, $actuales));\r
        foreach ($nuevos as $uid) {\r
            Db::ejecutar('INSERT INTO rq_responsables (rq_id, usuario_id) VALUES (?, ?)', [$rqId, $uid]);\r
        }\r
        return $nuevos;\r
    }\r
\r
    private static function nombresResponsables($rqId)\r
    {\r
        $n = array_column(Db::todas('SELECT u.nombre FROM rq_responsables rr JOIN usuarios u ON u.id = rr.usuario_id WHERE rr.rq_id = ?', [$rqId]), 'nombre');\r
        if (!$n) return null;\r
        sort($n);\r
        return implode(', ', $n);\r
    }\r
\r
    private static function registrarEstado($rqId, $anterior, $nuevo, $usuarioId, $comentario)\r
    {\r
        Db::ejecutar('INSERT INTO rq_historial_estados (rq_id, estado_anterior_id, estado_nuevo_id, usuario_id, comentario) VALUES (?, ?, ?, ?, ?)',\r
            [$rqId, $anterior, $nuevo, $usuarioId, Util::textoONulo($comentario)]);\r
    }\r
\r
    private static function cambio($rqId, $campo, $antes, $despues, $usuarioId)\r
    {\r
        $a = $antes === null ? null : (string) $antes;\r
        $d = $despues === null ? null : (string) $despues;\r
        if ($a === $d) return false;\r
        Db::ejecutar('INSERT INTO rq_historial_cambios (rq_id, campo, valor_anterior, valor_nuevo, usuario_id) VALUES (?, ?, ?, ?, ?)',\r
            [$rqId, $campo, Util::recortar($a, 500), Util::recortar($d, 500), $usuarioId]);\r
        return true;\r
    }\r
\r
    // ------------------------------------------------------- armado de DTOs\r
\r
    /** Duración en días entre inicio y fin; si aún no hay fin, los transcurridos hasta hoy. Nunca negativa. */\r
    private static function duracion(array $r)\r
    {\r
        if ($r['fecha_inicio'] === null) return null;\r
        $hasta = $r['fecha_fin'] !== null ? $r['fecha_fin'] : Util::hoy();\r
        return max(0, Util::dias($r['fecha_inicio'], $hasta));\r
    }\r
\r
    /** Resumen de varios RQs con consultas agrupadas (sin N+1). */\r
    public static function resumenes(array $filas)\r
    {\r
        if (!$filas) return [];\r
        $ids = array_map('intval', array_column($filas, 'id'));\r
        $in = Db::marcas($ids);\r
\r
        $herr = [];\r
        foreach (Db::todas("SELECT rh.rq_id, h.id, h.nombre FROM rq_herramientas rh JOIN herramientas h ON h.id = rh.herramienta_id WHERE rh.rq_id IN ($in) ORDER BY h.nombre", $ids) as $h) {\r
            $herr[(int) $h['rq_id']][] = ['id' => (int) $h['id'], 'nombre' => $h['nombre']];\r
        }\r
        $resp = [];\r
        foreach (Db::todas("SELECT rr.rq_id, rr.usuario_id, u.nombre, u.correo, rr.rol_en_rq FROM rq_responsables rr JOIN usuarios u ON u.id = rr.usuario_id WHERE rr.rq_id IN ($in) ORDER BY rr.creado_en, rr.usuario_id", $ids) as $r) {\r
            $resp[(int) $r['rq_id']][] = ['usuarioId' => (int) $r['usuario_id'], 'nombre' => $r['nombre'], 'correo' => $r['correo'], 'rolEnRq' => $r['rol_en_rq']];\r
        }\r
        $extractos = [];\r
        foreach (Db::todas("SELECT rq_id, resumen_texto FROM rq_contenidos WHERE rq_id IN ($in)", $ids) as $c) $extractos[(int) $c['rq_id']] = $c['resumen_texto'];\r
        $adj = [];\r
        foreach (Db::todas("SELECT rq_id, COUNT(*) AS n FROM adjuntos_rq WHERE rq_id IN ($in) AND eliminado_en IS NULL AND tipo = 'ADJUNTO' GROUP BY rq_id", $ids) as $a) $adj[(int) $a['rq_id']] = (int) $a['n'];\r
        $com = [];\r
        foreach (Db::todas("SELECT rq_id, COUNT(*) AS n FROM rq_comentarios WHERE rq_id IN ($in) AND eliminado_en IS NULL GROUP BY rq_id", $ids) as $a) $com[(int) $a['rq_id']] = (int) $a['n'];\r
        $chk = [];\r
        foreach (Db::todas("SELECT rq_id, COUNT(*) AS total, SUM(CASE WHEN hecho = 1 THEN 1 ELSE 0 END) AS hechos FROM rq_checklist WHERE rq_id IN ($in) GROUP BY rq_id", $ids) as $a) {\r
            $chk[(int) $a['rq_id']] = [(int) $a['total'], (int) $a['hechos']];\r
        }\r
\r
        $fas = [];\r
        foreach (Db::todas("SELECT rq_id, COUNT(*) AS total, SUM(CASE WHEN estado = 'FINALIZADO' THEN 1 ELSE 0 END) AS hechas FROM rq_fases WHERE rq_id IN ($in) GROUP BY rq_id", $ids) as $a) {\r
            $fas[(int) $a['rq_id']] = [(int) $a['total'], (int) $a['hechas']];\r
        }\r
\r
        $creadores = [];\r
        $uids = array_values(array_unique(array_map('intval', array_column($filas, 'creado_por'))));\r
        if ($uids) foreach (Db::todas('SELECT id, nombre FROM usuarios WHERE id IN (' . Db::marcas($uids) . ')', $uids) as $a) $creadores[(int) $a['id']] = $a['nombre'];\r
        $sol = Solicitud::de($ids);\r
\r
        $res = [];\r
        foreach ($filas as $r) {\r
            $id = (int) $r['id'];\r
            $res[] = [\r
                'id' => $id,\r
                'codigo' => $r['codigo'],\r
                'titulo' => $r['titulo'],\r
                'cliente' => $r['cliente_id'] === null ? null : ['id' => (int) $r['cliente_id'], 'nombre' => $r['cliente_nombre']],\r
                'herramientas' => $herr[$id] ?? [],\r
                'estado' => Flujo::dtoEstado($r, 'e_'),\r
                'fechaInicio' => $r['fecha_inicio'],\r
                'fechaFin' => $r['fecha_fin'],\r
                'duracionDias' => self::duracion($r),\r
                'enCurso' => $r['fecha_fin'] === null && $r['fecha_inicio'] !== null,\r
                'responsables' => $resp[$id] ?? [],\r
                'extracto' => $extractos[$id] ?? null,\r
                'adjuntos' => $adj[$id] ?? 0,\r
                'comentarios' => $com[$id] ?? 0,\r
                'checklistTotal' => ($chk[$id] ?? [0, 0])[0],\r
                'checklistHechos' => ($chk[$id] ?? [0, 0])[1],\r
                'fasesTotal' => ($fas[$id] ?? [0, 0])[0],\r
                'fasesFinalizadas' => ($fas[$id] ?? [0, 0])[1],\r
                'creadoPorId' => (int) $r['creado_por'],\r
                'creadoPor' => $creadores[(int) $r['creado_por']] ?? null,\r
                'direccion' => $sol[$id]['direccion'] ?? null,\r
                'portadaUrl' => $r['portada_url'],\r
                'portadaColor' => $r['portada_color'],\r
                'version' => (int) $r['version'],\r
                'creadoEn' => Util::iso($r['creado_en']),\r
                'actualizadoEn' => Util::iso($r['actualizado_en']),\r
                'terminadoEn' => Util::iso($r['terminado_en']),\r
            ];\r
        }\r
        return $res;\r
    }\r
\r
    public static function armarDetalle(array $rq)\r
    {\r
        $c = Db::una('SELECT contenido, version FROM rq_contenidos WHERE rq_id = ?', [$rq['id']]);\r
        $creador = Db::valor('SELECT nombre FROM usuarios WHERE id = ?', [$rq['creado_por']]);\r
        return [\r
            'rq' => self::resumenes([$rq])[0],\r
            'contenido' => $c && $c['contenido'] !== null ? json_decode($c['contenido']) : null,\r
            'contenidoVersion' => $c ? (int) $c['version'] : null,\r
            'creadoPor' => $creador,\r
        ];\r
    }\r
}\r
`,Salud_default=`<?php\r
\r
/**\r
 * GET /api/salud — diagnóstico del servidor para el primer despliegue: versión de PHP, extensiones, conexión a la base,\r
 * almacenamiento y límites de subida. Público a propósito y sin secretos (no muestra claves, hosts ni usuarios).\r
 */\r
class Salud\r
{\r
    private static $MENSAJES_DB = [\r
        1045 => 'usuario o contraseña rechazados',\r
        1044 => 'el usuario no tiene permiso sobre la base',\r
        1049 => 'la base de datos no existe',\r
        2002 => 'no se alcanza el servidor MySQL (¿firewall o nombre incorrecto?)',\r
        2006 => 'el servidor MySQL cerró la conexión',\r
        9002 => 'conexión rechazada',\r
    ];\r
\r
    public static function diagnostico($p, $u)\r
    {\r
        $extensiones = [];\r
        foreach (['pdo_mysql', 'curl', 'openssl', 'mbstring', 'json', 'fileinfo', 'zlib', 'simplexml'] as $e) $extensiones[$e] = extension_loaded($e);\r
\r
        $db = ['ok' => false, 'detalle' => null];\r
        try {\r
            Db::valor('SELECT 1');\r
            $db['ok'] = true;\r
            $db['tablas'] = (int) Db::valor("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE()");\r
            $db['cifrado'] = (Db::una("SHOW SESSION STATUS LIKE 'Ssl_cipher'")['Value'] ?? '') !== '';\r
        } catch (Throwable $e) {\r
            $codigo = $e instanceof PDOException && isset($e->errorInfo[1]) ? (int) $e->errorInfo[1] : (int) $e->getCode();\r
            error_log('Diagnóstico: error de base de datos: ' . $e->getMessage());\r
            $db['detalle'] = 'error ' . $codigo . ': ' . (self::$MENSAJES_DB[$codigo] ?? 'ver el registro de errores de PHP');\r
        }\r
\r
        $tipo = (string) Config::get('STORAGE_TIPO', 'local');\r
        $almacenamiento = ['tipo' => $tipo, 'configurado' => $tipo === 'azure-blob'\r
            ? strpos((string) Config::get('AZURE_STORAGE_CONNECTION_STRING', ''), 'AccountKey=') !== false\r
            : true];\r
\r
        $acceso = ['microsoft' => Microsoft::habilitado(), 'piloto' => strlen((string) Config::get('ACCESO_PILOTO_CLAVE', '')) >= 8 && !Microsoft::habilitado(), // con Microsoft el piloto se apaga solo\r
            'dev' => Config::bool('DEV_LOGIN', false)];\r
\r
        $limites = ['upload_max_filesize' => ini_get('upload_max_filesize'), 'post_max_size' => ini_get('post_max_size'),\r
            'memory_limit' => ini_get('memory_limit')];\r
        $aMb = function ($v) { $n = (int) $v; $u = strtolower(substr(trim((string) $v), -1)); return $u === 'g' ? $n * 1024 : ($u === 'k' ? $n / 1024 : ($u === 'm' ? $n : $n / 1048576)); };\r
\r
        $problemas = [];\r
        if (version_compare(PHP_VERSION, '7.4', '<')) $problemas[] = 'PHP ' . PHP_VERSION . ' es demasiado antiguo (se necesita 7.4 o más)';\r
        foreach ($extensiones as $e => $cargada) if (!$cargada && !in_array($e, ['fileinfo', 'zlib', 'simplexml'], true)) $problemas[] = "falta la extensión PHP $e";\r
        if (strlen((string) Config::get('JWT_SECRET', '')) < 32) $problemas[] = 'JWT_SECRET falta o tiene menos de 32 caracteres';\r
        if (!$db['ok']) $problemas[] = 'sin conexión a la base de datos: ' . $db['detalle'];\r
        if ($db['ok'] && $db['tablas'] < 15) $problemas[] = 'la base casi no tiene tablas (¿se aplicaron las migraciones?)';\r
        if ($db['ok'] && $db['tablas'] >= 15) {\r
            try {\r
                if (!Db::una("SHOW COLUMNS FROM usuarios LIKE 'password_hash'")) {\r
                    $problemas[] = 'faltan las contraseñas personales en la base: ejecuta backend/src/main/resources/db/migration/V9__password_usuarios.sql (HeidiSQL, sobre gestor_rq)';\r
                }\r
                if (!Db::una("SHOW COLUMNS FROM rq_checklist LIKE 'responsable_id'")) {\r
                    $problemas[] = 'faltan los responsables de los puntos del checklist: ejecuta backend/src/main/resources/db/migration/V13__checklist_responsable.sql (HeidiSQL, sobre gestor_rq)';\r
                }\r
                if (!Db::una("SELECT 1 FROM roles WHERE codigo = 'COORDINADOR'")) {\r
                    $problemas[] = 'falta el rol COORDINADOR en la base: ejecuta backend/src/main/resources/db/migration/V8__rol_coordinador_y_flujo.sql (en HeidiSQL, sobre gestor_rq)';\r
                }\r
                if (!Db::una("SHOW COLUMNS FROM requerimientos LIKE 'terminado_en'") || !Db::una("SELECT 1 FROM roles WHERE codigo = 'COMERCIAL'")\r
                    || !Db::una("SELECT 1 FROM estados WHERE codigo = 'ASIGNADO'")) {\r
                    $problemas[] = 'falta la migración V10 (rol COMERCIAL, estados Asignado y En desarrollo): ejecuta backend/src/main/resources/db/migration/V10__comercial_asignacion_y_estados.sql en HeidiSQL sobre gestor_rq ANTES de usar esta versión';\r
                }\r
                if (!Db::una("SHOW TABLES LIKE 'rq_fases'")) {\r
                    $problemas[] = 'falta la migración V11 (fases de RQ): ejecuta backend/src/main/resources/db/migration/V11__fases_de_rq.sql en HeidiSQL sobre gestor_rq ANTES de usar esta versión';\r
                }\r
                if (!Db::una("SHOW TABLES LIKE 'soportes'")) {\r
                    $problemas[] = 'falta la migración V12 (soportes): ejecuta backend/src/main/resources/db/migration/V12__soportes.sql en HeidiSQL sobre gestor_rq ANTES de usar esta versión';\r
                }\r
            } catch (Throwable $e) {\r
                $problemas[] = 'no se pudo comprobar la migración V8';\r
            }\r
        }\r
        if (!$almacenamiento['configurado']) $problemas[] = 'falta AZURE_STORAGE_CONNECTION_STRING';\r
        if ($tipo === 'local') {\r
            $raiz = (string) Config::get('STORAGE_ROOT', __DIR__ . '/../../storage');\r
            if (!is_dir($raiz) && !@mkdir($raiz, 0775, true)) $problemas[] = "no existe y no se pudo crear la carpeta de archivos (STORAGE_ROOT = $raiz): crea la carpeta o cambia la ruta";\r
            elseif (!is_writable($raiz)) $problemas[] = "la carpeta de archivos no es escribible (STORAGE_ROOT = $raiz): revisa los permisos";\r
            elseif (strpos(str_replace('\\\\', '/', realpath($raiz) ?: $raiz), str_replace('\\\\', '/', realpath(__DIR__ . '/../..') ?: '/////')) === 0) {\r
                $problemas[] = 'STORAGE_ROOT está DENTRO de la carpeta de la aplicación: al subir una versión nueva por WinSCP podrías perder los archivos. Usa una carpeta fuera (p. ej. /home/mintaka-archivos)';\r
            }\r
        }\r
        if ($aMb($limites['upload_max_filesize']) < 8 || $aMb($limites['post_max_size']) < 9) {\r
            $problemas[] = 'los límites de subida de PHP (' . $limites['upload_max_filesize'] . ' / ' . $limites['post_max_size'] . ') son menores que 8 MB; revisa api/.user.ini (puede tardar unos minutos en aplicarse)';\r
        }\r
        if (!$acceso['microsoft'] && !$acceso['piloto'] && !$acceso['dev']) $problemas[] = 'no hay ningún método de acceso configurado (Microsoft, piloto o desarrollo)';\r
        if ($acceso['dev']) $problemas[] = 'DEV_LOGIN está activo: cualquiera podría entrar como administrador. Desactívalo en un servidor accesible por otros';\r
\r
        Http::json([\r
            'ok' => count($problemas) === 0,\r
            'problemas' => $problemas,\r
            'php' => PHP_VERSION,\r
            'extensiones' => $extensiones,\r
            'intl' => class_exists('Normalizer'),\r
            'baseDeDatos' => $db,\r
            'almacenamiento' => $almacenamiento,\r
            'acceso' => $acceso,\r
            'limites' => $limites,\r
            'zonaHoraria' => date_default_timezone_get(),\r
            'horaServidor' => date('c'),\r
        ]);\r
    }\r
}\r
`,Solicitud_default=`<?php\r
\r
/**\r
 * Datos de la solicitud de un RQ que vienen de Smartsheet: «Dirección» y el correo de quien lo pidió.\r
 * («Solicitado por» no se guarda aquí: es el creador del RQ, requerimientos.creado_por.)\r
 * La tabla se crea sola (rq_solicitud), igual que presencia o usuario_fotos: no hace falta migración.\r
 */\r
class Solicitud\r
{\r
    /** Crea la tabla si falta. Llamar ANTES de abrir una transacción: el CREATE TABLE confirma la transacción en curso. */\r
    public static function asegurar()\r
    {\r
        Db::ejecutar('CREATE TABLE IF NOT EXISTS rq_solicitud (\r
            rq_id BIGINT NOT NULL PRIMARY KEY,\r
            direccion VARCHAR(200) NULL,\r
            solicitante_correo VARCHAR(200) NULL,\r
            CONSTRAINT fk_solicitud_rq FOREIGN KEY (rq_id) REFERENCES requerimientos (id) ON DELETE CASCADE\r
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');\r
    }\r
\r
    private static function conTabla(callable $fn)\r
    {\r
        try {\r
            return $fn();\r
        } catch (PDOException $e) {\r
            if ((int) ($e->errorInfo[1] ?? 0) !== 1146) throw $e;\r
            self::asegurar();\r
            return $fn();\r
        }\r
    }\r
\r
    /** [rq_id => ['direccion' => …, 'correo' => …]] de los RQs pedidos. */\r
    public static function de(array $ids)\r
    {\r
        if (!$ids) return [];\r
        $in = Db::marcas($ids);\r
        $filas = self::conTabla(function () use ($in, $ids) {\r
            return Db::todas("SELECT rq_id, direccion, solicitante_correo FROM rq_solicitud WHERE rq_id IN ($in)", $ids);\r
        });\r
        $r = [];\r
        foreach ($filas as $f) $r[(int) $f['rq_id']] = ['direccion' => $f['direccion'], 'correo' => $f['solicitante_correo']];\r
        return $r;\r
    }\r
\r
    /** Guarda (o corrige) los datos; lo que venga vacío no borra lo que ya había. */\r
    public static function guardar($rqId, $direccion, $correo)\r
    {\r
        $direccion = trim((string) $direccion); $correo = trim((string) $correo);\r
        if ($direccion === '' && $correo === '') return;\r
        self::conTabla(function () use ($rqId, $direccion, $correo) {\r
            Db::ejecutar('INSERT INTO rq_solicitud (rq_id, direccion, solicitante_correo) VALUES (?, ?, ?)\r
                          ON DUPLICATE KEY UPDATE direccion = COALESCE(VALUES(direccion), direccion), solicitante_correo = COALESCE(VALUES(solicitante_correo), solicitante_correo)',\r
                [$rqId, $direccion === '' ? null : mb_substr($direccion, 0, 200), $correo === '' ? null : mb_substr(mb_strtolower($correo), 0, 200)]);\r
        });\r
    }\r
}\r
`,Soportes_default=`<?php\r
\r
/**\r
 * Soportes: interrupciones no planificadas (alguien pide ayuda con una app) que registra la propia persona que las atiende\r
 * (desarrollador, coordinador o administrador); nadie se los asigna. Sirven para los indicadores: en qué se fue el tiempo.\r
 * No hay cronómetro manual: el soporte nace «en curso» con la hora de inicio, se cierra con un botón y los minutos se calculan solos\r
 * (se pueden corregir). También se puede registrar uno que ya terminó indicando cuántos minutos tomó.\r
 */\r
class Soportes\r
{\r
    const MAX_MINUTOS = 1440;\r
    const MINUTOS_POR_DEFECTO_MAX = 480; // un soporte olvidado abierto no cuenta más de 8 h salvo que se corrija\r
    const ESTANCADO_MIN = 480;           // abierto 8 h o más: estancado (alerta al coordinador, al administrador y a la propia persona)\r
    const CRITICO_MIN = 1440;            // abierto 1 día o más\r
    const MAX_EVIDENCIA = 5 * 1024 * 1024;\r
\r
    const SELECT = 'SELECT s.*, u.nombre AS usuario_nombre, c.nombre AS cliente_nombre, h.nombre AS herramienta_nombre, ev.url AS evidencia_url,\r
            TIMESTAMPDIFF(MINUTE, s.inicio, COALESCE(s.cierre, NOW(6))) AS transcurridos\r
        FROM soportes s JOIN usuarios u ON u.id = s.usuario_id LEFT JOIN clientes c ON c.id = s.cliente_id LEFT JOIN herramientas h ON h.id = s.herramienta_id\r
        LEFT JOIN soporte_evidencias ev ON ev.soporte_id = s.id';\r
\r
    private static $tablasListas = false;\r
\r
    /**\r
     * Crea (una vez por petición) las tablas auxiliares si aún no existen, como \`presencia\` y \`usuario_fotos\`: no hace falta migración.\r
     *  - soporte_evidencias: la imagen del correo que concluye el soporte (obligatoria para cerrar uno en curso)\r
     *  - soporte_avisos: qué alertas de «estancado» ya se enviaron (una por soporte y nivel)\r
     */\r
    public static function asegurar()\r
    {\r
        if (self::$tablasListas) return;\r
        Db::ejecutar('CREATE TABLE IF NOT EXISTS soporte_evidencias (\r
            soporte_id BIGINT NOT NULL PRIMARY KEY,\r
            url VARCHAR(200) NOT NULL,\r
            subido_en DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),\r
            CONSTRAINT fk_evidencia_soporte FOREIGN KEY (soporte_id) REFERENCES soportes (id) ON DELETE CASCADE\r
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');\r
        Db::ejecutar('CREATE TABLE IF NOT EXISTS soporte_avisos (\r
            soporte_id BIGINT NOT NULL,\r
            nivel VARCHAR(10) NOT NULL,\r
            creado_en DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),\r
            PRIMARY KEY (soporte_id, nivel),\r
            CONSTRAINT fk_aviso_soporte FOREIGN KEY (soporte_id) REFERENCES soportes (id) ON DELETE CASCADE\r
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');\r
        self::$tablasListas = true;\r
    }\r
\r
    public static function dto(array $s)\r
    {\r
        $abierto = $s['cierre'] === null;\r
        return [\r
            'id' => (int) $s['id'],\r
            'usuarioId' => (int) $s['usuario_id'],\r
            'usuario' => $s['usuario_nombre'],\r
            'titulo' => $s['titulo'],\r
            'cliente' => $s['cliente_id'] === null ? null : ['id' => (int) $s['cliente_id'], 'nombre' => $s['cliente_nombre']],\r
            'herramienta' => $s['herramienta_id'] === null ? null : ['id' => (int) $s['herramienta_id'], 'nombre' => $s['herramienta_nombre']],\r
            'nota' => $s['nota'],\r
            'inicio' => Util::iso($s['inicio']),\r
            'cierre' => Util::iso($s['cierre']),\r
            'enCurso' => $abierto,\r
            'minutos' => $abierto ? (int) $s['transcurridos'] : (int) $s['minutos'],\r
            'evidenciaUrl' => $s['evidencia_url'] ?? null,\r
            'estancado' => $abierto && (int) $s['transcurridos'] >= self::ESTANCADO_MIN,\r
            'critico' => $abierto && (int) $s['transcurridos'] >= self::CRITICO_MIN,\r
        ];\r
    }\r
\r
    private static function cargar($id)\r
    {\r
        self::asegurar();\r
        $s = Db::una(self::SELECT . ' WHERE s.id = ?', [$id]);\r
        if (!$s) throw NegocioException::noEncontrado('Soporte', $id);\r
        return $s;\r
    }\r
\r
    private static function exigirDuenoOGestor(array $s, array $u)\r
    {\r
        if ((int) $s['usuario_id'] !== (int) $u['id'] && !Permisos::gestor($u)) throw NegocioException::prohibido('Este soporte lo registró otra persona');\r
    }\r
\r
    private static function entero($v, $campo, $min, $max)\r
    {\r
        if (!is_int($v) && !(is_string($v) && ctype_digit($v))) throw NegocioException::validacion([$campo => 'debe ser un número entero']);\r
        $n = (int) $v;\r
        if ($n < $min || $n > $max) throw NegocioException::validacion([$campo => "debe estar entre $min y $max"]);\r
        return $n;\r
    }\r
\r
    private static function catalogo($tabla, $id, $campo)\r
    {\r
        if ($id === null || $id === '' || $id === 0) return null;\r
        if (!is_int($id) && !(is_string($id) && ctype_digit($id))) throw NegocioException::validacion([$campo => 'valor no válido']);\r
        if (!Db::una("SELECT 1 FROM $tabla WHERE id = ?", [(int) $id])) throw NegocioException::invalido(strtoupper($campo) . '_INVALIDO', 'No existe el elemento elegido');\r
        return (int) $id;\r
    }\r
\r
    /** GET /api/soportes?usuarioId=&desde=&hasta=&abiertos=: cada quien ve los suyos; el coordinador, los de cualquiera. */\r
    public static function listar($p, $u)\r
    {\r
        self::asegurar();\r
        $w = ['1 = 1'];\r
        $params = [];\r
        if (!Permisos::gestor($u)) {\r
            $w[] = 's.usuario_id = ?';\r
            $params[] = $u['id'];\r
        } elseif (Http::consulta('usuarioId') !== null) {\r
            $w[] = 's.usuario_id = ?';\r
            $params[] = (int) Http::consulta('usuarioId');\r
        }\r
        $desde = Util::fecha(Http::consulta('desde'), 'desde');\r
        $hasta = Util::fecha(Http::consulta('hasta'), 'hasta');\r
        if ($desde) { $w[] = 's.inicio >= ?'; $params[] = $desde . ' 00:00:00'; }\r
        if ($hasta) { $w[] = 's.inicio < ?'; $params[] = date('Y-m-d', strtotime($hasta . ' +1 day')) . ' 00:00:00'; }\r
        if (Http::consultaBool('abiertos', false)) $w[] = 's.cierre IS NULL';\r
        $limite = min(max((int) Http::consulta('limite', 100), 1), 300);\r
        Http::json(array_map([self::class, 'dto'], Db::todas(self::SELECT . ' WHERE ' . implode(' AND ', $w) . " ORDER BY s.inicio DESC, s.id DESC LIMIT $limite", $params)));\r
    }\r
\r
    /** POST /api/soportes {titulo, clienteId?, herramientaId?, nota?, terminado?, minutos?} */\r
    public static function crear($p, $u)\r
    {\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('titulo', true, 255)->texto('nota', false, 1000)->ok();\r
        $cliente = self::catalogo('clientes', $b->clienteId ?? null, 'clienteId');\r
        $herramienta = self::catalogo('herramientas', $b->herramientaId ?? null, 'herramientaId');\r
        $terminado = !empty($b->terminado);\r
        $nota = Util::textoONulo($b->nota ?? null);\r
        if ($terminado) {\r
            $min = self::entero($b->minutos ?? null, 'minutos', 1, self::MAX_MINUTOS);\r
            $id = Db::insertar('INSERT INTO soportes (usuario_id, titulo, cliente_id, herramienta_id, nota, inicio, cierre, minutos) VALUES (?, ?, ?, ?, ?, NOW(6) - INTERVAL ' . $min . ' MINUTE, NOW(6), ?)',\r
                [$u['id'], trim($b->titulo), $cliente, $herramienta, $nota, $min]);\r
        } else {\r
            $id = Db::insertar('INSERT INTO soportes (usuario_id, titulo, cliente_id, herramienta_id, nota, inicio) VALUES (?, ?, ?, ?, ?, NOW(6))',\r
                [$u['id'], trim($b->titulo), $cliente, $herramienta, $nota]);\r
        }\r
        Http::json(self::dto(self::cargar($id)), 201);\r
    }\r
\r
    /** POST /api/soportes/{id}/cerrar {minutos?}: por defecto, el tiempo transcurrido. */\r
    public static function cerrar($p, $u)\r
    {\r
        $s = self::cargar((int) $p['id']);\r
        self::exigirDuenoOGestor($s, $u);\r
        if ($s['cierre'] !== null) throw NegocioException::conflicto('YA_CERRADO', 'Este soporte ya estaba cerrado');\r
        if (empty($s['evidencia_url'])) {\r
            throw NegocioException::invalido('EVIDENCIA_REQUERIDA', 'Para cerrar el soporte sube la imagen del correo que lo concluye');\r
        }\r
        $b = Http::cuerpo();\r
        $min = isset($b->minutos) ? self::entero($b->minutos, 'minutos', 1, self::MAX_MINUTOS) : max(1, min((int) $s['transcurridos'], self::MINUTOS_POR_DEFECTO_MAX));\r
        Db::ejecutar('UPDATE soportes SET cierre = NOW(6), minutos = ? WHERE id = ?', [$min, $s['id']]);\r
        Http::json(self::dto(self::cargar((int) $s['id'])));\r
    }\r
\r
    /** PUT /api/soportes/{id} {titulo, clienteId?, herramientaId?, nota?, minutos?} */\r
    public static function actualizar($p, $u)\r
    {\r
        $s = self::cargar((int) $p['id']);\r
        self::exigirDuenoOGestor($s, $u);\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('titulo', true, 255)->texto('nota', false, 1000)->ok();\r
        $cliente = self::catalogo('clientes', $b->clienteId ?? null, 'clienteId');\r
        $herramienta = self::catalogo('herramientas', $b->herramientaId ?? null, 'herramientaId');\r
        $min = $s['cierre'] !== null && isset($b->minutos) ? self::entero($b->minutos, 'minutos', 1, self::MAX_MINUTOS) : $s['minutos'];\r
        Db::ejecutar('UPDATE soportes SET titulo = ?, cliente_id = ?, herramienta_id = ?, nota = ?, minutos = ? WHERE id = ?',\r
            [trim($b->titulo), $cliente, $herramienta, Util::textoONulo($b->nota ?? null), $min, $s['id']]);\r
        Http::json(self::dto(self::cargar((int) $s['id'])));\r
    }\r
\r
    public static function eliminar($p, $u)\r
    {\r
        $s = self::cargar((int) $p['id']);\r
        self::exigirDuenoOGestor($s, $u);\r
        Db::ejecutar('DELETE FROM soportes WHERE id = ?', [$s['id']]);\r
        if (!empty($s['evidencia_url'])) Adjuntos::borrarImagenPorUrl($s['evidencia_url']);\r
        Http::sinContenido();\r
    }\r
\r
    /** POST /api/soportes/{id}/evidencia (multipart, campo «archivo»): la imagen del correo que concluye el soporte. Reemplaza la anterior. */\r
    public static function subirEvidencia($p, $u)\r
    {\r
        $s = self::cargar((int) $p['id']);\r
        self::exigirDuenoOGestor($s, $u);\r
        $nueva = Adjuntos::guardarImagenPropia($u, self::MAX_EVIDENCIA);\r
        $url = '/api/imagenes/' . $nueva['clave_almacenamiento'];\r
        Db::ejecutar('INSERT INTO soporte_evidencias (soporte_id, url) VALUES (?, ?) ON DUPLICATE KEY UPDATE url = VALUES(url), subido_en = CURRENT_TIMESTAMP(6)', [$s['id'], $url]);\r
        if (!empty($s['evidencia_url'])) Adjuntos::borrarImagenPorUrl($s['evidencia_url']);\r
        Http::json(self::dto(self::cargar((int) $s['id'])), 201);\r
    }\r
\r
    /**\r
     * POST /api/soportes/{id}/ayuda {mensaje?}: la persona avisa a coordinadores y administradores (campana) de que está atascada con este soporte.\r
     * Como mucho un aviso cada 5 minutos por persona, para que no se use como timbre.\r
     */\r
    public static function pedirAyuda($p, $u)\r
    {\r
        $s = self::cargar((int) $p['id']);\r
        if ((int) $s['usuario_id'] !== (int) $u['id']) throw NegocioException::prohibido('Solo quien atiende el soporte puede pedir ayuda por él');\r
        if ($s['cierre'] !== null) throw NegocioException::conflicto('YA_CERRADO', 'Este soporte ya está cerrado');\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('mensaje', false, 300)->ok();\r
        if (Db::una("SELECT 1 FROM notificaciones WHERE actor_id = ? AND tipo = 'SOPORTE_AYUDA' AND creado_en > NOW(6) - INTERVAL 5 MINUTE LIMIT 1", [$u['id']])) {\r
            throw NegocioException::conflicto('AYUDA_RECIENTE', 'Ya avisaste hace pocos minutos. Espera un poco o habla directamente con el coordinador.');\r
        }\r
        $extra = Util::textoONulo($b->mensaje ?? null);\r
        $texto = $u['nombre'] . ' pide ayuda con el soporte «' . Util::recortar($s['titulo'], 100) . '» (lleva ' . self::duracion((int) $s['transcurridos']) . ')' . ($extra === null ? '' : ': ' . $extra);\r
        $destinatarios = array_unique(array_merge(Usuarios::idsPorRol('ADMIN'), Usuarios::idsPorRol('COORDINADOR')));\r
        $enviados = 0;\r
        foreach ($destinatarios as $uid) {\r
            if ((int) $uid === (int) $u['id']) continue;\r
            Db::ejecutar("INSERT INTO notificaciones (usuario_id, rq_id, tipo, mensaje, actor_id) VALUES (?, NULL, 'SOPORTE_AYUDA', ?, ?)", [$uid, Util::recortar($texto, 400), $u['id']]);\r
            $enviados++;\r
        }\r
        Http::json(['avisados' => $enviados]);\r
    }\r
\r
    private static function duracion($min)\r
    {\r
        return $min >= 60 ? floor($min / 60) . ' h ' . ($min % 60) . ' min' : $min . ' min';\r
    }\r
}\r
`,TextoPlano_default=`<?php\r
\r
/** Extrae el texto plano de un documento Tiptap/ProseMirror (objeto decodificado de JSON) para usarlo como extracto. */\r
class TextoPlano\r
{\r
    public static function extracto($documento, $maxCaracteres)\r
    {\r
        if (!is_object($documento) && !is_array($documento)) return null;\r
        $sb = '';\r
        self::recorrer($documento, $sb, $maxCaracteres + 1);\r
        $texto = trim(preg_replace('/\\s+/u', ' ', $sb));\r
        if ($texto === '') return null;\r
        return mb_strlen($texto) > $maxCaracteres ? trim(mb_substr($texto, 0, $maxCaracteres - 1)) . '…' : $texto;\r
    }\r
\r
    private static function recorrer($nodo, &$sb, $limite)\r
    {\r
        if (mb_strlen($sb) >= $limite) return;\r
        if (!is_object($nodo)) return;\r
        if (isset($nodo->text) && is_string($nodo->text)) $sb .= $nodo->text;\r
        if (isset($nodo->content) && is_array($nodo->content)) {\r
            foreach ($nodo->content as $hijo) {\r
                self::recorrer($hijo, $sb, $limite);\r
                if (is_object($hijo) && (($hijo->type ?? null) !== 'text')) $sb .= ' ';\r
            }\r
        }\r
    }\r
}\r
`,Usuarios_default=`<?php\r
\r
/** Usuarios y roles: consultas compartidas y endpoints de /api/usuarios y /api/preferencias. */\r
class Usuarios\r
{\r
    /** Añade los roles (ordenados) a una lista de filas de usuarios y los convierte a UsuarioDto. */\r
    public static function dtos(array $filas)\r
    {\r
        if (!$filas) return [];\r
        $ids = array_column($filas, 'id');\r
        $roles = self::rolesDe($ids);\r
        $res = [];\r
        foreach ($filas as $u) {\r
            $res[] = [\r
                'id' => (int) $u['id'],\r
                'correo' => $u['correo'],\r
                'nombre' => $u['nombre'],\r
                'activo' => Util::bool($u['activo']),\r
                'conClave' => !empty($u['password_hash']), // nunca se envía el hash, solo si existe\r
                'roles' => $roles[(int) $u['id']] ?? [],\r
            ];\r
        }\r
        return $res;\r
    }\r
\r
    /** @return array id usuario => [códigos de rol ordenados] */\r
    public static function rolesDe(array $ids)\r
    {\r
        $res = [];\r
        if (!$ids) return $res;\r
        $filas = Db::todas(\r
            'SELECT ur.usuario_id, r.codigo FROM usuario_roles ur JOIN roles r ON r.id = ur.rol_id WHERE ur.usuario_id IN (' . Db::marcas($ids) . ') ORDER BY r.codigo',\r
            array_values($ids)\r
        );\r
        foreach ($filas as $f) $res[(int) $f['usuario_id']][] = $f['codigo'];\r
        return $res;\r
    }\r
\r
    public static function porId($id)\r
    {\r
        return Db::una('SELECT * FROM usuarios WHERE id = ?', [$id]);\r
    }\r
\r
    public static function dtoPorId($id)\r
    {\r
        $u = self::porId($id);\r
        return $u ? self::dtos([$u])[0] : null;\r
    }\r
\r
    /** Ids de los administradores activos (reciben los avisos de solicitudes de eliminación). */\r
    public static function idsPorRol($codigo)\r
    {\r
        return array_map('intval', array_column(Db::todas(\r
            'SELECT DISTINCT u.id FROM usuarios u JOIN usuario_roles ur ON ur.usuario_id = u.id JOIN roles r ON r.id = ur.rol_id WHERE r.codigo = ? AND u.activo = 1',\r
            [$codigo]\r
        ), 'id'));\r
    }\r
\r
    /** Valida que existan todos los códigos de rol y devuelve sus ids. */\r
    private static function resolverRoles($codigos)\r
    {\r
        $codigos = array_values(array_unique((array) $codigos));\r
        if (!$codigos) throw NegocioException::invalido('ROL_REQUERIDO', 'El usuario debe tener al menos un rol');\r
        $filas = Db::todas('SELECT id, codigo FROM roles WHERE codigo IN (' . Db::marcas($codigos) . ')', $codigos);\r
        if (count($filas) !== count($codigos)) throw NegocioException::invalido('ROL_INVALIDO', 'Alguno de los roles no existe');\r
        return array_map('intval', array_column($filas, 'id'));\r
    }\r
\r
    private static function asignarRoles($usuarioId, array $rolIds)\r
    {\r
        Db::ejecutar('DELETE FROM usuario_roles WHERE usuario_id = ?', [$usuarioId]);\r
        foreach ($rolIds as $rid) {\r
            Db::ejecutar('INSERT INTO usuario_roles (usuario_id, rol_id) VALUES (?, ?)', [$usuarioId, $rid]);\r
        }\r
    }\r
\r
    /** Solo un administrador puede dar el rol ADMIN. */\r
    private static function exigirPuedeDarRoles(array $actor, $roles)\r
    {\r
        if (!Auth::esAdmin($actor) && in_array('ADMIN', (array) $roles, true)) {\r
            throw NegocioException::prohibido('Solo un administrador puede dar el rol Administrador');\r
        }\r
    }\r
\r
    // ---------------------------------------------------------------- endpoints\r
\r
    public static function listar($p, $u)\r
    {\r
        $soloActivos = Http::consultaBool('soloActivos', true);\r
        $filas = Db::todas('SELECT * FROM usuarios ' . ($soloActivos ? 'WHERE activo = 1 ' : '') . 'ORDER BY nombre ASC');\r
        Http::json(self::dtos($filas));\r
    }\r
\r
    public static function codigosRol($p, $u)\r
    {\r
        Http::json(array_column(Db::todas('SELECT codigo FROM roles ORDER BY codigo'), 'codigo'));\r
    }\r
\r
    public static function crear($p, $u)\r
    {\r
        $b = Http::cuerpo();\r
        // 'correo' es el nombre de usuario con el que entra la persona (puede ser un correo o no).\r
        (new Validar($b))->texto('correo', true)->usuario('correo')->texto('nombre', true, 120)->lista('roles', true, true)->ok();\r
        self::exigirPuedeDarRoles($u, $b->roles);\r
        $correo = Util::usuario($b->correo);\r
        if (Db::una('SELECT id FROM usuarios WHERE LOWER(correo) = ?', [$correo])) {\r
            throw NegocioException::conflicto('USUARIO_DUPLICADO', 'Ya existe un usuario con ese nombre de usuario');\r
        }\r
        $clave = isset($b->clave) && is_string($b->clave) && $b->clave !== '' ? $b->clave : null;\r
        if ($clave !== null) self::validarClave($clave); // antes de crear nada: si es inválida no queda un usuario a medias\r
        $rolIds = self::resolverRoles($b->roles);\r
        $id = Db::transaccion(function () use ($correo, $b, $rolIds) {\r
            $id = Db::insertar('INSERT INTO usuarios (correo, nombre) VALUES (?, ?)', [$correo, trim($b->nombre)]);\r
            self::asignarRoles($id, $rolIds);\r
            return $id;\r
        });\r
        if ($clave !== null) self::guardarClave($id, $clave);\r
        Http::json(self::dtoPorId($id), 201);\r
    }\r
\r
    public static function actualizar($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        $usuario = self::porId($id);\r
        if (!$usuario) throw NegocioException::noEncontrado('Usuario', $id);\r
        $b = Http::cuerpo();\r
        // El coordinador gestiona usuarios, pero nunca toca a un administrador ni da ese rol.\r
        if (!Auth::esAdmin($u) && in_array('ADMIN', self::rolesDe([(int) $id])[(int) $id] ?? [], true)) {\r
            throw NegocioException::prohibido('Solo un administrador puede modificar a otro administrador');\r
        }\r
        if (isset($b->roles)) self::exigirPuedeDarRoles($u, $b->roles);\r
        $nombre = isset($b->nombre) && is_string($b->nombre) && trim($b->nombre) !== '' ? mb_substr(trim($b->nombre), 0, 120) : $usuario['nombre'];\r
        $correo = $usuario['correo'];\r
        if (isset($b->correo) && is_string($b->correo) && Util::usuario($b->correo) !== mb_strtolower($usuario['correo'])) {\r
            (new Validar($b))->usuario('correo')->ok();\r
            $correo = Util::usuario($b->correo);\r
            if (Db::una('SELECT id FROM usuarios WHERE LOWER(correo) = ? AND id <> ?', [$correo, $id])) {\r
                throw NegocioException::conflicto('USUARIO_DUPLICADO', 'Ya existe un usuario con ese nombre de usuario');\r
            }\r
        }\r
        $activo = isset($b->activo) ? ($b->activo ? 1 : 0) : (int) $usuario['activo'];\r
        $rolIds = isset($b->roles) ? self::resolverRoles($b->roles) : null;\r
        Db::transaccion(function () use ($id, $nombre, $correo, $activo, $rolIds) {\r
            Db::ejecutar('UPDATE usuarios SET nombre = ?, correo = ?, activo = ? WHERE id = ?', [$nombre, $correo, $activo, $id]);\r
            if ($rolIds !== null) self::asignarRoles($id, $rolIds);\r
        });\r
        Http::json(self::dtoPorId($id));\r
    }\r
\r
    /**\r
     * Elimina un usuario SOLO si no dejó huella (RQs creados o asignados, comentarios, historial, adjuntos…): la base lo impide con\r
     * sus claves foráneas y entonces se responde 409 sugiriendo desactivarlo, que conserva el historial y le cierra el acceso igual.\r
     */\r
    public static function eliminar($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        $usuario = self::porId($id);\r
        if (!$usuario) throw NegocioException::noEncontrado('Usuario', $id);\r
        if ($id === (int) $u['id']) throw NegocioException::conflicto('NO_TE_ELIMINES', 'No puedes eliminar tu propio usuario');\r
        if (!Auth::esAdmin($u) && in_array('ADMIN', self::rolesDe([$id])[$id] ?? [], true)) {\r
            throw NegocioException::prohibido('Solo un administrador puede eliminar a otro administrador');\r
        }\r
        try {\r
            Db::transaccion(function () use ($id) {\r
                Db::ejecutar('DELETE FROM usuario_roles WHERE usuario_id = ?', [$id]);\r
                try { Db::ejecutar('DELETE FROM presencia WHERE usuario_id = ?', [$id]); } catch (PDOException $e) { /* la tabla puede no existir aún */ }\r
                Db::ejecutar('DELETE FROM usuarios WHERE id = ?', [$id]);\r
            });\r
        } catch (PDOException $e) {\r
            if ((int) ($e->errorInfo[1] ?? 0) === 1451) { // la base lo impide: tiene historial\r
                throw NegocioException::conflicto('USUARIO_CON_HISTORIAL',\r
                    'No se puede eliminar a ' . $usuario['nombre'] . ' porque ya tiene actividad (RQs, comentarios o historial). Desactívalo: no podrá entrar y se conserva el historial.');\r
            }\r
            throw $e;\r
        }\r
        Http::sinContenido();\r
    }\r
\r
    // ---------------------------------------------------------------- contraseñas\r
\r
    /** Valida y guarda una contraseña personal (solo el hash bcrypt). */\r
    private static function validarClave($clave)\r
    {\r
        if (strlen($clave) < 6) throw NegocioException::invalido('CLAVE_DEBIL', 'La contraseña debe tener al menos 6 caracteres');\r
        if (strlen($clave) > 72) throw NegocioException::invalido('CLAVE_LARGA', 'La contraseña no puede superar 72 caracteres');\r
    }\r
\r
    public static function guardarClave($usuarioId, $clave)\r
    {\r
        self::validarClave($clave);\r
        try {\r
            Db::ejecutar('UPDATE usuarios SET password_hash = ?, password_cambiada_en = NOW(6) WHERE id = ?', [password_hash($clave, PASSWORD_DEFAULT), $usuarioId]);\r
        } catch (PDOException $e) {\r
            if ((int) ($e->errorInfo[1] ?? 0) === 1054) throw new NegocioException(503, 'MIGRACION_PENDIENTE', 'Falta ejecutar la migración V9 (contraseñas) en la base de datos.');\r
            throw $e;\r
        }\r
    }\r
\r
    /** El coordinador gestiona contraseñas, pero nunca las de un administrador. */\r
    private static function exigirPuedeTocarClave(array $actor, $id)\r
    {\r
        if (!self::porId($id)) throw NegocioException::noEncontrado('Usuario', $id);\r
        if (!Auth::esAdmin($actor) && in_array('ADMIN', self::rolesDe([$id])[$id] ?? [], true)) {\r
            throw NegocioException::prohibido('Solo un administrador puede cambiar la contraseña de otro administrador');\r
        }\r
    }\r
\r
    public static function establecerClave($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        self::exigirPuedeTocarClave($u, $id);\r
        $b = Http::cuerpo();\r
        (new Validar($b))->texto('clave', true, 200)->ok();\r
        self::guardarClave($id, (string) $b->clave);\r
        Http::json(self::dtoPorId($id));\r
    }\r
\r
    /** Quita la contraseña personal: la cuenta vuelve a entrar solo con Microsoft 365 o con el código compartido. */\r
    public static function quitarClave($p, $u)\r
    {\r
        $id = (int) $p['id'];\r
        self::exigirPuedeTocarClave($u, $id);\r
        try {\r
            Db::ejecutar('UPDATE usuarios SET password_hash = NULL, password_cambiada_en = NULL WHERE id = ?', [$id]);\r
        } catch (PDOException $e) {\r
            if ((int) ($e->errorInfo[1] ?? 0) === 1054) throw new NegocioException(503, 'MIGRACION_PENDIENTE', 'Falta ejecutar la migración V9 (contraseñas) en la base de datos.');\r
            throw $e;\r
        }\r
        Http::json(self::dtoPorId($id));\r
    }\r
\r
    // ------------------------------------------------------------- preferencias\r
\r
    public static function fondo($p, $u)\r
    {\r
        $f = Db::valor('SELECT fondo FROM usuarios WHERE id = ?', [$u['id']]);\r
        Http::json(['fondo' => $f]);\r
    }\r
\r
    public static function cambiarFondo($p, $u)\r
    {\r
        $b = Http::cuerpo();\r
        $fondo = Util::textoONulo($b->fondo ?? null);\r
        // color:#RRGGBB | grad:clave | img:/api/imagenes/uuid — no se aceptan URLs externas arbitrarias.\r
        $valido = '/^(color:#[0-9A-Fa-f]{6}|grad:[a-z0-9-]{1,30}|img:\\/api\\/imagenes\\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/';\r
        if ($fondo !== null && !preg_match($valido, $fondo)) throw NegocioException::invalido('FONDO_INVALIDO', 'Fondo no válido');\r
        Db::ejecutar('UPDATE usuarios SET fondo = ? WHERE id = ?', [$fondo, $u['id']]);\r
        Http::json(['fondo' => $fondo]);\r
    }\r
}\r
`,Util_default=`<?php\r
\r
/** Utilidades pequeñas compartidas por los módulos. */\r
class Util\r
{\r
    /** DATETIME(6) en UTC → "2026-10-20T15:10:40.168175Z" (o null). */\r
    public static function iso($dt)\r
    {\r
        if ($dt === null || $dt === '') return null;\r
        $d = DateTime::createFromFormat('Y-m-d H:i:s.u', $dt, new DateTimeZone('UTC'));\r
        if ($d === false) $d = DateTime::createFromFormat('Y-m-d H:i:s', $dt, new DateTimeZone('UTC'));\r
        if ($d === false) return null;\r
        return $d->format('Y-m-d\\TH:i:s.u\\Z');\r
    }\r
\r
    public static function hoy()\r
    {\r
        return date('Y-m-d');\r
    }\r
\r
    /** Días entre dos fechas Y-m-d (b - a). */\r
    public static function dias($a, $b)\r
    {\r
        return (int) round((strtotime($b . ' UTC') - strtotime($a . ' UTC')) / 86400);\r
    }\r
\r
    /** Nombre de usuario para entrar: se recorta, los espacios repetidos se vuelven uno y no distingue mayúsculas («Ana  Pérez» = «ana pérez»). */\r
    public static function usuario($v)\r
    {\r
        return mb_strtolower(trim(preg_replace('/\\s+/u', ' ', (string) $v)));\r
    }\r
\r
    public static function bool($v)\r
    {\r
        return (bool) (int) $v;\r
    }\r
\r
    /** Escapa % _ \\ para un LIKE ... ESCAPE '\\\\'. */\r
    public static function like($texto)\r
    {\r
        return '%' . str_replace(['\\\\', '%', '_'], ['\\\\\\\\', '\\\\%', '\\\\_'], mb_strtolower(trim($texto))) . '%';\r
    }\r
\r
    public static function recortar($s, $max)\r
    {\r
        if ($s === null) return null;\r
        return mb_strlen($s) > $max ? mb_substr($s, 0, $max - 3) . '...' : $s;\r
    }\r
\r
    /** Fecha "Y-m-d" válida o null (los campos de fecha del cuerpo llegan como texto ISO). */\r
    public static function fecha($v, $campo = 'fecha')\r
    {\r
        if ($v === null || $v === '') return null;\r
        $d = DateTime::createFromFormat('Y-m-d', (string) $v);\r
        if ($d === false || $d->format('Y-m-d') !== $v) {\r
            throw NegocioException::validacion([$campo => 'fecha no válida']);\r
        }\r
        return $v;\r
    }\r
\r
    /** 2026-10-21 → 21/10/2026 (para mensajes). */\r
    public static function fechaCorta($f)\r
    {\r
        if ($f === null || $f === '') return '—';\r
        $p = explode('-', substr((string) $f, 0, 10));\r
        return count($p) === 3 ? $p[2] . '/' . $p[1] . '/' . $p[0] : (string) $f;\r
    }\r
\r
    /** Texto o null (cadena vacía = null). */\r
    public static function textoONulo($v)\r
    {\r
        if ($v === null) return null;\r
        $t = trim((string) $v);\r
        return $t === '' ? null : $t;\r
    }\r
}\r
`,Validar_default=`<?php\r
\r
/** Validación de cuerpos JSON (equivale a las anotaciones @NotBlank/@Size del backend Java). */\r
class Validar\r
{\r
    private $errores = [];\r
    private $cuerpo;\r
\r
    public function __construct($cuerpo)\r
    {\r
        $this->cuerpo = $cuerpo;\r
    }\r
\r
    public function texto($campo, $obligatorio, $max = null)\r
    {\r
        $v = $this->cuerpo->$campo ?? null;\r
        if ($v !== null && !is_string($v)) {\r
            $this->errores[$campo] = 'debe ser texto';\r
        } elseif ($obligatorio && ($v === null || trim($v) === '')) {\r
            $this->errores[$campo] = 'no debe estar vacío';\r
        } elseif ($max !== null && $v !== null && mb_strlen($v) > $max) {\r
            $this->errores[$campo] = "el tamaño debe estar entre 0 y $max";\r
        }\r
        return $this;\r
    }\r
\r
    public function patron($campo, $regex, $mensaje)\r
    {\r
        $v = $this->cuerpo->$campo ?? null;\r
        if ($v !== null && !preg_match($regex, (string) $v)) $this->errores[$campo] = $mensaje;\r
        return $this;\r
    }\r
\r
    public function requerido($campo)\r
    {\r
        if (!isset($this->cuerpo->$campo)) $this->errores[$campo] = 'no debe ser nulo';\r
        return $this;\r
    }\r
\r
    public function lista($campo, $obligatoria = false, $noVacia = false)\r
    {\r
        $v = $this->cuerpo->$campo ?? null;\r
        if ($v !== null && !is_array($v)) $this->errores[$campo] = 'debe ser una lista';\r
        elseif ($obligatoria && $v === null) $this->errores[$campo] = 'no debe ser nulo';\r
        elseif ($noVacia && (!is_array($v) || count($v) === 0)) $this->errores[$campo] = 'no debe estar vacío';\r
        return $this;\r
    }\r
\r
    public function correo($campo)\r
    {\r
        $v = $this->cuerpo->$campo ?? null;\r
        if ($v !== null && !filter_var($v, FILTER_VALIDATE_EMAIL)) $this->errores[$campo] = 'debe ser una dirección de correo electrónico con formato correcto';\r
        return $this;\r
    }\r
\r
    /** Nombre de usuario para entrar: 3 a 100 caracteres (cualquier letra, número, espacio o signo). Puede ser un correo, un nombre con espacios o cualquier otro. */\r
    public function usuario($campo)\r
    {\r
        $v = $this->cuerpo->$campo ?? null;\r
        if ($v !== null && !preg_match('/^[\\p{L}\\p{N}][^\\p{C}]{2,99}$/u', Util::usuario($v))) {\r
            $this->errores[$campo] = 'debe tener de 3 a 100 caracteres y empezar con una letra o un número';\r
        }\r
        return $this;\r
    }\r
\r
    /** Lanza el error 400 si algún campo falló. */\r
    public function ok()\r
    {\r
        if ($this->errores) throw NegocioException::validacion($this->errores);\r
    }\r
}\r
`,bootstrap_default=`<?php\r
// Arranque común. Compatible con PHP 7.4+ (el servidor de destino puede ser más antiguo que el de desarrollo).\r
\r
if (!function_exists('str_starts_with')) {\r
    function str_starts_with($h, $n) { return $n === '' || strpos($h, $n) === 0; }\r
}\r
if (!function_exists('str_contains')) {\r
    function str_contains($h, $n) { return $n === '' || strpos($h, $n) !== false; }\r
}\r
\r
// Una clase por archivo, con el mismo nombre (sin namespaces: el proyecto es pequeño).\r
spl_autoload_register(function ($clase) {\r
    $archivo = __DIR__ . '/' . $clase . '.php';\r
    if (is_file($archivo)) require $archivo;\r
});\r
\r
date_default_timezone_set(Config::get('TIMEZONE', 'America/Guayaquil'));\r
mb_internal_encoding('UTF-8');\r
`,rutas_default=`<?php\r
\r
/** Tabla de rutas de la API (equivale a los @RestController del backend Java). */\r
\r
$ADMIN = ['ADMIN'];\r
$CREA = ['ADMIN', 'ANALISTA', 'COMERCIAL']; // sube RQs y da de alta clientes/herramientas\r
$GESTION = ['ADMIN', 'COORDINADOR'];      // asigna responsables y gestiona usuarios\r
$SOPORTE = ['ADMIN', 'COORDINADOR', 'DESARROLLADOR']; // registran soportes (los suyos)\r
$TODOS = ['ADMIN', 'ANALISTA', 'COMERCIAL', 'COORDINADOR', 'DESARROLLADOR']; // los demás permisos se comprueban por RQ (Permisos)\r
\r
$r = new Router();\r
\r
// ---- Diagnóstico del servidor (público, sin secretos)\r
$r->get('/api/salud', ['Salud', 'diagnostico'], true);\r
\r
// ---- Autenticación\r
$r->get('/api/auth/config', ['AuthApi', 'config'], true);\r
$r->post('/api/auth/dev-login', ['AuthApi', 'devLogin'], true);\r
$r->post('/api/auth/piloto', ['AuthApi', 'piloto'], true);\r
$r->post('/api/auth/microsoft', ['AuthApi', 'microsoft'], true);\r
$r->get('/api/auth/me', ['AuthApi', 'yo']);\r
$r->put('/api/auth/mi-clave', ['AuthApi', 'miClave']);\r
\r
// ---- Catálogos, usuarios y preferencias\r
$r->get('/api/clientes', ['Catalogos', 'clientes']);\r
$r->post('/api/clientes', ['Catalogos', 'crearCliente'], false, $CREA);\r
$r->put('/api/clientes/{id}', ['Catalogos', 'editarCliente'], false, $CREA);\r
$r->get('/api/herramientas', ['Catalogos', 'herramientas']);\r
$r->post('/api/herramientas', ['Catalogos', 'crearHerramienta'], false, $CREA);\r
$r->put('/api/herramientas/{id}', ['Catalogos', 'editarHerramienta'], false, $CREA);\r
\r
$r->get('/api/usuarios', ['Usuarios', 'listar']);\r
$r->get('/api/usuarios/fotos', ['Fotos', 'mapa']);\r
$r->post('/api/usuarios/yo/foto', ['Fotos', 'cambiar']);\r
$r->delete('/api/usuarios/yo/foto', ['Fotos', 'quitar']);\r
$r->get('/api/usuarios/roles', ['Usuarios', 'codigosRol']);\r
$r->post('/api/usuarios', ['Usuarios', 'crear'], false, $GESTION);\r
$r->put('/api/usuarios/{id}', ['Usuarios', 'actualizar'], false, $GESTION);\r
$r->delete('/api/usuarios/{id}', ['Usuarios', 'eliminar'], false, $GESTION);\r
$r->put('/api/usuarios/{id}/clave', ['Usuarios', 'establecerClave'], false, $GESTION);\r
$r->delete('/api/usuarios/{id}/clave', ['Usuarios', 'quitarClave'], false, $GESTION);\r
$r->get('/api/preferencias/fondo', ['Usuarios', 'fondo']);\r
$r->put('/api/preferencias/fondo', ['Usuarios', 'cambiarFondo']);\r
\r
// ---- Flujo de estados\r
$r->get('/api/flujo', ['Flujo', 'endpoint']);\r
\r
// ---- Requerimientos\r
$r->get('/api/rqs', ['Rqs', 'listar']);\r
$r->get('/api/rqs/tablero', ['Rqs', 'tablero']);\r
$r->get('/api/rqs/calendario', ['Rqs', 'calendario']);\r
$r->get('/api/rqs/{id}', ['Rqs', 'detalle']);\r
$r->get('/api/rqs/{id}/historial', ['Rqs', 'historial']);\r
$r->post('/api/rqs', ['Rqs', 'crear'], false, $CREA);\r
$r->put('/api/rqs/{id}', ['Rqs', 'actualizar'], false, $TODOS);\r
$r->put('/api/rqs/{id}/contenido', ['Rqs', 'guardarContenido'], false, $TODOS);\r
$r->put('/api/rqs/{id}/portada', ['Rqs', 'portada'], false, $TODOS);\r
$r->put('/api/rqs/{id}/responsables', ['Rqs', 'responsables'], false, $GESTION); // solo el coordinador (o admin) asigna\r
$r->post('/api/rqs/{id}/transicion', ['Rqs', 'transicion']);\r
$r->delete('/api/rqs/{id}', ['Rqs', 'eliminar'], false, $GESTION); // administrador y coordinador eliminan sin pedir permiso\r
\r
// ---- Comentarios y checklist\r
$r->get('/api/rqs/{rqId}/comentarios', ['RqExtras', 'comentarios']);\r
$r->post('/api/rqs/{rqId}/comentarios', ['RqExtras', 'comentar']);\r
$r->delete('/api/comentarios/{id}', ['RqExtras', 'borrarComentario']);\r
$r->get('/api/rqs/{rqId}/checklist', ['RqExtras', 'checklist']);\r
$r->post('/api/rqs/{rqId}/checklist', ['RqExtras', 'agregarItem']);\r
$r->put('/api/checklist/{id}', ['RqExtras', 'actualizarItem']);\r
$r->delete('/api/checklist/{id}', ['RqExtras', 'borrarItem']);\r
\r
// ---- Adjuntos e imágenes\r
$r->get('/api/rqs/{rqId}/adjuntos', ['Adjuntos', 'listar']);\r
$r->post('/api/rqs/{rqId}/adjuntos', ['Adjuntos', 'subir']);\r
$r->post('/api/rqs/{rqId}/imagenes', ['Adjuntos', 'subirImagen'], false, $TODOS);\r
$r->post('/api/imagenes', ['Adjuntos', 'subirImagenSuelta']);\r
$r->get('/api/adjuntos/{id}/descargar', ['Adjuntos', 'descargar']);\r
$r->get('/api/imagenes/{clave}', ['Adjuntos', 'imagen'], true); // público: <img> no envía Bearer; la clave es un UUID\r
$r->delete('/api/adjuntos/{id}', ['Adjuntos', 'eliminar']);\r
\r
// ---- Presencia (quién está y dónde; ruta ligera: no toca la base)\r
$r->post('/api/presencia', ['Presencia', 'actualizar'], true);\r
\r
// ---- Notificaciones, actividad y tiempo real (consulta periódica)\r
$r->get('/api/actividad', ['Notificaciones', 'actividad']);\r
$r->get('/api/notificaciones', ['Notificaciones', 'listar']);\r
$r->get('/api/notificaciones/no-leidas', ['Notificaciones', 'noLeidas']);\r
$r->post('/api/notificaciones/leer-todas', ['Notificaciones', 'leerTodas']);\r
$r->post('/api/notificaciones/{id}/leida', ['Notificaciones', 'leida']);\r
$r->get('/api/eventos/desde', ['Notificaciones', 'eventosDesde']);\r
\r
// ---- Indicadores y bandeja «Por atender» (solo coordinador y administrador)\r
$r->get('/api/kpis', ['Kpis', 'resumen'], false, $GESTION);\r
$r->get('/api/atencion', ['Atencion', 'resumen'], false, $GESTION);\r
\r
// ---- Fases de un RQ (ver: todos; proponer: quien atiende el RQ; asignar: coordinador/administrador)\r
$r->get('/api/rqs/{rqId}/fases', ['Fases', 'listar']);\r
$r->post('/api/rqs/{rqId}/fases', ['Fases', 'crear']);\r
$r->put('/api/rqs/{rqId}/fases/{faseId}', ['Fases', 'actualizar']);\r
$r->put('/api/rqs/{rqId}/fases/{faseId}/asignacion', ['Fases', 'asignar'], false, $GESTION);\r
$r->post('/api/rqs/{rqId}/fases/{faseId}/estado', ['Fases', 'estado']);\r
$r->delete('/api/rqs/{rqId}/fases/{faseId}', ['Fases', 'eliminar']);\r
$r->get('/api/fases', ['Fases', 'deUsuario']);\r
\r
// ---- Soportes (los registra quien los atiende)\r
$r->get('/api/soportes', ['Soportes', 'listar'], false, $SOPORTE);\r
$r->post('/api/soportes', ['Soportes', 'crear'], false, $SOPORTE);\r
$r->put('/api/soportes/{id}', ['Soportes', 'actualizar'], false, $SOPORTE);\r
$r->post('/api/soportes/{id}/cerrar', ['Soportes', 'cerrar'], false, $SOPORTE);\r
$r->post('/api/soportes/{id}/evidencia', ['Soportes', 'subirEvidencia'], false, $SOPORTE);\r
$r->post('/api/soportes/{id}/ayuda', ['Soportes', 'pedirAyuda'], false, $SOPORTE);\r
$r->delete('/api/soportes/{id}', ['Soportes', 'eliminar'], false, $SOPORTE);\r
\r
// ---- Documentos (páginas estilo Notion)\r
$r->get('/api/paginas', ['Paginas', 'listar']);\r
$r->get('/api/paginas/{id}', ['Paginas', 'detalle']);\r
$r->post('/api/paginas', ['Paginas', 'crear']);\r
$r->put('/api/paginas/{id}', ['Paginas', 'actualizar']);\r
$r->delete('/api/paginas/{id}', ['Paginas', 'eliminar']);\r
\r
// ---- Eliminación con aprobación y papelera\r
$r->get('/api/rqs/{id}/impacto-eliminacion', ['Eliminacion', 'impacto']);\r
$r->post('/api/rqs/{id}/solicitud-eliminacion', ['Eliminacion', 'solicitar']);\r
$r->get('/api/solicitudes-eliminacion', ['Eliminacion', 'listar'], false, $GESTION);\r
$r->post('/api/solicitudes-eliminacion/{id}/aprobar', ['Eliminacion', 'aprobar'], false, $GESTION);\r
$r->post('/api/solicitudes-eliminacion/{id}/rechazar', ['Eliminacion', 'rechazar'], false, $GESTION);\r
// ---- Sincronizar con Smartsheet (CSV exportado; solo administrador)\r
$r->post('/api/importaciones/smartsheet', ['ImportacionApi', 'smartsheet'], false, $ADMIN);\r
$r->get('/api/papelera', ['Eliminacion', 'papelera'], false, $GESTION);\r
$r->post('/api/papelera/{id}/restaurar', ['Eliminacion', 'restaurar'], false, $GESTION);\r
\r
return $r;\r
`;const v$3=`playground-log`,d$1=(e,...t)=>{T$1.dispatchEvent(new CustomEvent(v$3,{detail:{log:e,args:t}}))},E$2=(e,...t)=>{switch(typeof e.message==`string`?Reflect.set(e,`message`,c$2(e.message)):e.message.message&&typeof e.message.message==`string`&&Reflect.set(e.message,`message`,c$2(e.message.message)),e.severity){case o.Debug:console.debug(e.message,...t);break;case o.Info:console.info(e.message,...t);break;case o.Warn:console.warn(e.message,...t);break;case o.Error:console.error(e.message,...t);break;case o.Fatal:console.error(e.message,...t);break;default:console.log(e.message,...t)}},w$1=e=>e instanceof Error?[e.message,e.stack].join(`
`):JSON.stringify(e,null,2),g$2=[],f=e=>{g$2.push(e)},l=e=>{if(e.raw===!0)f(e.message);else{let t=M$1(typeof e.message==`object`?w$1(e.message):e.message,e.severity,e.prefix??n.JS);f(t)}},o={Fatal:{name:`fatal`,level:0},Error:{name:`error`,level:1},Warn:{name:`warn`,level:2},Log:{name:`log`,level:3},Info:{name:`info`,level:4},Debug:{name:`debug`,level:5}},n={WASM:`Wasm Crash`,PHP:`PHP`,JS:`JavaScript`};var b$3=class extends EventTarget{constructor(e=[]){super(),this.fatalErrorEvent=`playground-fatal-error`,this.severity=o.Info,this.handlers=e}getLogs(){return this.handlers.includes(l)?[...g$2]:(this.error(`Logs aren't stored because the logToMemory handler isn't registered.
				If you're using a custom logger instance, make sure to register logToMemory handler.
			`),[])}logMessage(e,...t){let r={...e,severity:e.severity??o.Log};for(let e of this.handlers)r.severity.level<=this.severity.level&&e(r,...t)}setSeverityFilterLevel(e){this.severity=e}log(e,...t){this.logMessage({message:e,severity:o.Log,prefix:n.JS,raw:!1},...t)}debug(e,...t){this.logMessage({message:e,severity:o.Debug,prefix:n.JS,raw:!1},...t)}info(e,...t){this.logMessage({message:e,severity:o.Info,prefix:n.JS,raw:!1},...t)}warn(e,...t){this.logMessage({message:e,severity:o.Warn,prefix:n.JS,raw:!1},...t)}error(e,...t){this.logMessage({message:e,severity:o.Error,prefix:n.JS,raw:!1},...t)}};const P$3=()=>[l,E$2,d$1],T$1=new b$3(P$3()),c$2=e=>e.replace(/\t/g,``),M$1=(e,t,r)=>{let i=/* @__PURE__ */ new Date,a=new Intl.DateTimeFormat(`en-GB`,{year:`numeric`,month:`short`,day:`2-digit`,timeZone:`UTC`}).format(i).replace(/ /g,`-`),s=new Intl.DateTimeFormat(`en-GB`,{hour:`2-digit`,minute:`2-digit`,second:`2-digit`,hour12:!1,timeZone:`UTC`,timeZoneName:`short`}).format(i),C=a+` `+s;return e=c$2(e),`[${C}] ${r} ${t.name}: ${e}`},m$2=Symbol(`SleepFinished`);function b$2(e){return new Promise(t=>{setTimeout(()=>t(m$2),e)})}var E$1=class extends Error{constructor(){super(`Acquiring lock timed out`)}},v$2=class{constructor({concurrency:e,timeout:t}){this._running=0,this.concurrency=e,this.timeout=t,this.queue=[]}get remaining(){return this.concurrency-this.running}get running(){return this._running}async acquire(){if(this._running>=this.concurrency){let e=new Promise(e=>{this.queue.push(e)});if(this.timeout!==void 0){let t=this.queue.at(-1);if(await Promise.race([e,b$2(this.timeout)])===m$2)throw this.queue.splice(this.queue.indexOf(t),1),new E$1}else await e}this._running++;let e=!1;return()=>{e||(e=!0,this._running--,this.queue.length>0&&this.queue.shift()())}}async run(e){let t=await this.acquire();try{return await e()}finally{t()}}};function g$1(...e){function t(e){return e.substring(e.length-1)===`/`}let r=e.join(`/`),i=r[0]===`/`,a=t(r);return r=c$1(r),!r&&!i&&(r=`.`),r&&a&&!t(r)&&(r+=`/`),r}function I$2(e,t){if(e.includes(`\0`)||t.includes(`\0`))return;let r=c$1(t);if(!r)return;let i=c$1(e.startsWith(`/`)?e:g$1(r,e));if(i!==r&&y$2(r,i))return i}function j$2(e,t){let r=c$1(g$1(e,t));return y$2(e,r)?r:void 0}function W$1(e){if(e===`/`)return`/`;e=c$1(e);let t=e.lastIndexOf(`/`);return t===-1?``:t===0?`/`:e.substr(0,t)}function F$2(e){if(e===`/`)return`/`;e=c$1(e);let t=e.lastIndexOf(`/`);return t===-1?e:e.substr(t+1)}function c$1(e){let t=e[0]===`/`;return e=P$2(e.split(`/`).filter(e=>!!e),!t).join(`/`),(t?`/`:``)+e.replace(/\/$/,``)}function P$2(e,t){let r=0;for(let t=e.length-1;t>=0;t--){let i=e[t];i===`.`?e.splice(t,1):i===`..`?(e.splice(t,1),r++):r&&(e.splice(t,1),r--)}if(t)for(;r;r--)e.unshift(`..`);return e}function y$2(e,t){return e===`/`||(e=c$1(e),t=c$1(t),t.startsWith(e+`/`)||t===e)}var w=class{constructor(){this.listeners={}}emit(e,t){this.listeners[e]&&this.listeners[e].forEach(function(e){e(t)})}on(e,t){this.listeners[e]||(this.listeners[e]=[]),this.listeners[e].push(t)}once(e,t){let r=(...i)=>{this.off(e,r),t(...i)};this.on(e,r)}off(e,t){this.listeners[e]&&(this.listeners[e]=this.listeners[e].filter(e=>e!==t))}};function x$1(e){let t=0,r=``,i=[],a=``;for(let s=0;s<e.length;s++){let C=e[s];C===`\\`?((e[s+1]===`"`||e[s+1]===`'`)&&s++,a+=e[s]):t===0?C===`"`||C===`'`?(t=1,r=C):C.match(/\s/)?(a.trim().length&&i.push(a.trim()),a=C):i.length&&!a?a=i.pop()+C:a+=C:t===1&&(C===r?(t=0,r=``):a+=C)}return a&&i.push(a.trim()),i}var h$1=class extends w{constructor(e){if(super(),this.buffer=[],this.writing=!1,this.ended=!1,this.length=0,!e.write)throw Error(`WritablePolyfill requires write option`);this._write=e.write,this.highWaterMark=e.highWaterMark??16384,this.decodeStrings=e.decodeStrings??!0,this.defaultEncoding=e.defaultEncoding??`utf8`,this.defer=typeof queueMicrotask==`function`?queueMicrotask:e=>setTimeout(e,0)}write(e,t=this.defaultEncoding,r=()=>{}){if(typeof t==`function`&&(r=t,t=this.defaultEncoding),this.ended){let e=/* @__PURE__ */ Error(`write after end`),t=this.defer;return t(()=>r(e)),this.emit(`error`,e),!1}if(this.decodeStrings&&typeof e==`string`){if(typeof Buffer<`u`&&typeof Buffer.from==`function`)e=Buffer.from(e,t);else if(typeof TextEncoder<`u`)e=new TextEncoder().encode(e);else throw Error(`String chunks are not supported in this environment: Buffer and TextEncoder are unavailable.`);t=`buffer`}this.length+=e.length??1;let i=this.length>=this.highWaterMark;return this.buffer.push({chunk:e,encoding:t,cb:r}),this.writing||this._clearBuffer(),!i}end(e,t,r){typeof e==`function`?(r=e,e=void 0):typeof t==`function`&&(r=t,t=void 0),e!==void 0&&this.write(e,t,()=>{}),this.ended=!0,this.writing||this._clearBuffer(),r&&this.defer(r)}cork(){}uncork(){}setDefaultEncoding(e){return this.defaultEncoding=e,this}_clearBuffer(){let e=this.buffer.shift();e?(this.writing=!0,this._write(e.chunk,e.encoding,t=>{this.writing=!1,this.length-=e.chunk.length??1,t&&this.emit(`error`,t),e.cb(t),this.buffer.length?this._clearBuffer():(this.length<this.highWaterMark&&this.emit(`drain`),this.ended&&this.emit(`finish`))})):this.ended&&this.emit(`finish`)}};function S$3(e){return function(t,r=[],i={}){let a=new T,s=new _$1(a);return setTimeout(async()=>{let C=[];if(r.length)C=[t,...r];else if(typeof t==`string`)C=x$1(t);else if(Array.isArray(t))C=t;else throw Error(`Invalid command `,t);try{let t=e(C,s,i);if(typeof t!=`object`||!t||!(`then`in t))throw Error(`The program callback passed to createSpawnHandler() did not return a promise. It indicates there's a bug in your code. The callback must return a promise. PHP cannot interact with program that synchronously exists at the end of the proc_open() call. All the streams would be closed already. Make sure to put an "await new Promise(resolve => setTimeout(resolve, 1))before calling processApi.exit(0) in your callback to let PHP catch up with the stdout data.`);if(s.exited)throw Error(`The program callback passed to createSpawnHandler() exited synchronously. It indicates there's a bug in your code. The callback must return a promise. PHP cannot interact with program that synchronously exists at the end of the proc_open() call. All the streams would be closed already. Make sure to put an "await new Promise(resolve => setTimeout(resolve, 1))before calling processApi.exit(0) in your callback to let PHP catch up with the stdout data.`);a.emit(`spawn`,!0),await t}catch(e){a.emit(`error`,e),typeof e==`object`&&e&&`message`in e&&typeof e.message==`string`&&s.stderr(e.message),s.exit(1)}}),a}}var _$1=class extends w{constructor(e){super(),this.exited=!1,this.stdinBuffer=[],this.childProcess=e,e.on(`stdin`,e=>{this.stdinBuffer?this.stdinBuffer.push(e.slice()):this.emit(`stdin`,e)})}stdinEnd(){this.childProcess.stdin.ended||this.childProcess.stdin.end()}stdout(e){this.childProcess.stdout.write(e)}stdoutEnd(){this.childProcess.stdout.ended||this.childProcess.stdout.end()}stderr(e){this.childProcess.stderr.write(e)}stderrEnd(){this.childProcess.stderr.ended||this.childProcess.stderr.end()}notifySpawn(){this.childProcess.emit(`spawn`,!0)}exit(e){this.exited||(this.exited=!0,this.stdinEnd(),this.stdoutEnd(),this.stderrEnd(),this.childProcess.emit(`exit`,e))}on(e,t){if(super.on(e,t),e===`stdin`&&this.stdinBuffer){for(let e=0;e<this.stdinBuffer.length;e++)this.emit(`stdin`,this.stdinBuffer[e]);this.stdinBuffer=null}}};let M=9743;var T=class extends w{constructor(e=M++){super(),this.pid=e;let t=this;this.stdout=new h$1({write(e,r,i){t.stdout.emit(`data`,e),i()}}),this.stderr=new h$1({write:(e,r,i)=>{t.stderr.emit(`data`,e),i()}}),this.stdin=new h$1({write:(e,r,i)=>{t.emit(`stdin`,e),i()}})}};const A$2=Symbol.for(`@php-wasm/php-event-stdin-transfer`);function D$3(e){let t=0;e.forEach(e=>t+=e.length);let r=new Uint8Array(t),i=0;return e.forEach(e=>{r.set(e,i),i+=e.length}),r}function V$1(e){return D$3(e.map(e=>new Uint8Array(e))).buffer}var require_ini=/* @__PURE__ */ __commonJSMin(((e,t)=>{let{hasOwnProperty:r}=Object.prototype,i=(e,t={})=>{typeof t==`string`&&(t={section:t}),t.align=t.align===!0,t.newline=t.newline===!0,t.sort=t.sort===!0,t.whitespace=t.whitespace===!0||t.align===!0,t.platform=t.platform||typeof process<`u`&&process.platform,t.bracketedArray=t.bracketedArray!==!1;
/* istanbul ignore next */
let r=t.platform===`win32`?`\r
`:`
`,s=t.whitespace?` = `:`=`,C=[],$=t.sort?Object.keys(e).sort():Object.keys(e),ue=0;t.align&&(ue=L($.filter(t=>e[t]===null||Array.isArray(e[t])||typeof e[t]!=`object`).map(t=>Array.isArray(e[t])?`${t}[]`:t).concat([``]).reduce((e,t)=>L(e).length>=L(t).length?e:t)).length);let de=``,fe=t.bracketedArray?`[]`:``;for(let t of $){let i=e[t];if(i&&Array.isArray(i))for(let e of i)de+=L(`${t}${fe}`).padEnd(ue,` `)+s+L(e)+r;else i&&typeof i==`object`?C.push(t):de+=L(t).padEnd(ue,` `)+s+L(i)+r}t.section&&de.length&&(de=`[`+L(t.section)+`]`+(t.newline?r+r:r)+de);for(let s of C){let C=a(s,`.`).join(`\\.`),L=(t.section?t.section+`.`:``)+C,$=i(e[s],{...t,section:L});de.length&&$.length&&(de+=r),de+=$}return de};function a(e,t){var r=0,i=0,a=0,s=[];do if(a=e.indexOf(t,r),a!==-1){if(r=a+t.length,a>0&&e[a-1]===`\\`)continue;s.push(e.slice(i,a)),i=a+t.length}while(a!==-1);return s.push(e.slice(i)),s}let s=(e,t={})=>{t.bracketedArray=t.bracketedArray!==!1;let i=Object.create(null),s=i,C=null,L=/^\[([^\]]*)\]\s*$|^([^=]+)(=(.*))?$/i,ue=e.split(/[\r\n]+/g),de={};for(let e of ue){if(!e||e.match(/^\s*[;#]/)||e.match(/^\s*$/))continue;let a=e.match(L);if(!a)continue;if(a[1]!==void 0){if(C=$(a[1]),C===`__proto__`){s=Object.create(null);continue}s=i[C]=i[C]||Object.create(null);continue}let ue=$(a[2]),fe;t.bracketedArray?fe=ue.length>2&&ue.slice(-2)===`[]`:(de[ue]=(de?.[ue]||0)+1,fe=de[ue]>1);let pe=fe?ue.slice(0,-2):ue;if(pe===`__proto__`)continue;let Oe=!a[3]||$(a[4]),Ae=Oe===`true`||Oe===`false`||Oe===`null`?JSON.parse(Oe):Oe;fe&&(r.call(s,pe)?Array.isArray(s[pe])||(s[pe]=[s[pe]]):s[pe]=[]),Array.isArray(s[pe])?s[pe].push(Ae):s[pe]=Ae}let fe=[];for(let e of Object.keys(i)){if(!r.call(i,e)||typeof i[e]!=`object`||Array.isArray(i[e]))continue;let t=a(e,`.`);s=i;let C=t.pop(),L=C.replace(/\\\./g,`.`);for(let e of t)e!==`__proto__`&&((!r.call(s,e)||typeof s[e]!=`object`)&&(s[e]=Object.create(null)),s=s[e]);(s!==i||L!==C)&&(s[L]=i[e],fe.push(e))}for(let e of fe)delete i[e];return i},C=e=>e.startsWith(`"`)&&e.endsWith(`"`)||e.startsWith(`'`)&&e.endsWith(`'`),L=e=>typeof e!=`string`||e.match(/[=\r\n]/)||e.match(/^\[/)||e.length>1&&C(e)||e!==e.trim()?JSON.stringify(e):e.split(`;`).join(`\\;`).split(`#`).join(`\\#`),$=e=>{if(e=(e||``).trim(),C(e)){e.charAt(0)===`'`&&(e=e.slice(1,-1));try{e=JSON.parse(e)}catch{}}else{let t=!1,r=``;for(let i=0,a=e.length;i<a;i++){let a=e.charAt(i);if(t)`\\;#`.indexOf(a)===-1?r+=`\\`+a:r+=a,t=!1;else if(`;#`.indexOf(a)!==-1)break;else a===`\\`?t=!0:r+=a}return t&&(r+=`\\`),r.trim()}return e};t.exports={parse:s,decode:s,stringify:i,encode:i,safe:L,unsafe:$}})),import_ini=require_ini();function U$1(...e){let t=new Uint8Array(e.reduce((e,t)=>e+t.length,0)),r=0;for(let i of e)t.set(i,r),r+=i.length;return t}function S$2(e){if(e===void 0){let e=/* @__PURE__ */ new Uint8Array;return new TransformStream({transform(t){e=U$1(e,t)},flush(t){t.enqueue(e)}})}{let t=new ArrayBuffer(e||0),r=0;return new TransformStream({transform(e){new Uint8Array(t).set(e,r),r+=e.byteLength},flush(e){e.enqueue(new Uint8Array(t))}})}}function A$1(e,t){if(t===0)return new ReadableStream({start(e){e.close()}});let r=e.getReader({mode:`byob`}),i=0;return new ReadableStream({async pull(e){let{value:a,done:s}=await r.read(new Uint8Array(t-i));s?(r.releaseLock(),e.close()):(i+=a.length,e.enqueue(a),i>=t&&(r.releaseLock(),e.close()))},cancel(){r.cancel()}})}async function c(e,t){return t!==void 0&&(e=A$1(e,t)),await e.pipeThrough(S$2(t)).getReader().read().then(({value:e})=>e)}var E=class e extends File{static fromArrayBuffer(t,r,i){return new e(new ReadableStream({start(e){e.enqueue(new Uint8Array(t)),e.close()}}),r,i)}constructor(e,t,r){super([],t,{type:r?.type}),this.readableStream=e,this.filesize=r?.filesize}slice(){throw Error(`slice() is not possible on a StreamedFile`)}stream(){return this.readableStream}async text(){return new TextDecoder().decode(await this.arrayBuffer())}async arrayBuffer(){return await c(this.stream())}};ReadableStream.prototype[Symbol.asyncIterator]||(ReadableStream.prototype[Symbol.asyncIterator]=async function*(){let e=this.getReader();try{for(;;){let{done:t,value:r}=await e.read();if(t)return;yield r}}finally{e.releaseLock()}},ReadableStream.prototype.iterate=ReadableStream.prototype[Symbol.asyncIterator]);const H=new v$2({concurrency:10});var require___vite_browser_external=/* @__PURE__ */ __commonJSMin(((e,t)=>{t.exports={}})),ve=e=>{throw TypeError(e)},he$1=(e,t,r)=>t.has(e)||ve(`Cannot `+r),u=(e,t,r)=>(he$1(e,t,`read from private field`),r?r.call(e):t.get(e)),_=(e,t,r)=>t.has(e)?ve(`Cannot add the same private member more than once`):t instanceof WeakSet?t.add(e):t.set(e,r),x=(e,t,r,i)=>(he$1(e,t,`write to private field`),i?i.call(e,r):t.set(e,r),r),v$1=(e,t,r)=>(he$1(e,t,`access private method`),r),ErrnoError=class extends Error{constructor(e,t,r){super(t,r),this.name=`ErrnoError`,this.errno=e}};const FileErrorCodes={0:`No error occurred. System call completed successfully.`,1:`Argument list too long.`,2:`Permission denied.`,3:`Address in use.`,4:`Address not available.`,5:`Address family not supported.`,6:`Resource unavailable, or operation would block.`,7:`Connection already in progress.`,8:`Bad file descriptor.`,9:`Bad message.`,10:`Device or resource busy.`,11:`Operation canceled.`,12:`No child processes.`,13:`Connection aborted.`,14:`Connection refused.`,15:`Connection reset.`,16:`Resource deadlock would occur.`,17:`Destination address required.`,18:`Mathematics argument out of domain of function.`,19:`Reserved.`,20:`File exists.`,21:`Bad address.`,22:`File too large.`,23:`Host is unreachable.`,24:`Identifier removed.`,25:`Illegal byte sequence.`,26:`Operation in progress.`,27:`Interrupted function.`,28:`Invalid argument.`,29:`I/O error.`,30:`Socket is connected.`,31:`There is a directory under that path.`,32:`Too many levels of symbolic links.`,33:`File descriptor value too large.`,34:`Too many links.`,35:`Message too large.`,36:`Reserved.`,37:`Filename too long.`,38:`Network is down.`,39:`Connection aborted by network.`,40:`Network unreachable.`,41:`Too many files open in system.`,42:`No buffer space available.`,43:`No such device.`,44:`There is no such file or directory OR the parent directory does not exist.`,45:`Executable file format error.`,46:`No locks available.`,47:`Reserved.`,48:`Not enough space.`,49:`No message of the desired type.`,50:`Protocol not available.`,51:`No space left on device.`,52:`Function not supported.`,53:`The socket is not connected.`,54:`Not a directory or a symbolic link to a directory.`,55:`Directory not empty.`,56:`State not recoverable.`,57:`Not a socket.`,58:`Not supported, or operation not supported on socket.`,59:`Inappropriate I/O control operation.`,60:`No such device or address.`,61:`Value too large to be stored in data type.`,62:`Previous owner died.`,63:`Operation not permitted.`,64:`Broken pipe.`,65:`Protocol error.`,66:`Protocol not supported.`,67:`Protocol wrong type for socket.`,68:`Result too large.`,69:`Read-only file system.`,70:`Invalid seek.`,71:`No such process.`,72:`Reserved.`,73:`Connection timed out.`,74:`Text file busy.`,75:`Cross-device link.`,76:`Extension: Capabilities insufficient.`};function getEmscriptenFsError(e){let t=typeof e==`object`?e?.errno:null;if(t in FileErrorCodes)return FileErrorCodes[t]}function rethrowFileSystemError(e=``){return function(t){return function(...r){try{return t.apply(this,r)}catch(t){let i=typeof t==`object`?t?.errno:null;if(i in FileErrorCodes){let a=FileErrorCodes[i],s=typeof r[1]==`string`?r[1]:null;throw new ErrnoError(i,`${s===null?e:e.replaceAll(`{path}`,s)}: ${a}`,{cause:t})}throw t}}}}var FSHelpers=class e{static readFileAsText(t,r){return new TextDecoder().decode(e.readFileAsBuffer(t,r))}static readFileAsBuffer(e,t){return e.readFile(t)}static writeFile(e,t,r){e.writeFile(t,r)}static unlink(e,t){e.unlink(t)}static mv(t,r,i){try{let a=t.lookupPath(r).node.mount,s=e.fileExists(t,i)?t.lookupPath(i).node.mount:t.lookupPath(W$1(i)).node.mount;a.mountpoint===s.mountpoint?t.rename(r,i):(e.copyRecursive(t,r,i),e.isDir(t,r)?e.rmdir(t,r,{recursive:!0}):t.unlink(r))}catch(e){let t=getEmscriptenFsError(e);throw t?Error(`Could not move ${r} to ${i}: ${t}`,{cause:e}):e}}static rmdir(t,r,i={recursive:!0}){if(t.lookupPath(r,{follow:!1})?.node.mount.mountpoint===r)throw new ErrnoError(10);i!=null&&i.recursive&&e.listFiles(t,r).forEach(a=>{let s=`${r}/${a}`;!e.isSymlink(t,s)&&e.isDir(t,s)?e.rmdir(t,s,i):e.unlink(t,s)}),t.getPath(t.lookupPath(r).node)===t.cwd()&&t.chdir(g$1(t.cwd(),`..`)),t.rmdir(r)}static listFiles(t,r,i={prependPath:!1}){if(!e.fileExists(t,r))return[];try{let e=t.readdir(r).filter(e=>e!==`.`&&e!==`..`);if(i.prependPath){let t=r.replace(/\/$/,``);return e.map(e=>`${t}/${e}`)}return e}catch(e){return T$1.error(e,{path:r}),[]}}static isDir(t,r){return e.fileExists(t,r)?t.isDir(t.lookupPath(r,{follow:!0}).node.mode):!1}static isFile(t,r){return e.fileExists(t,r)?t.isFile(t.lookupPath(r,{follow:!0}).node.mode):!1}static symlink(e,t,r){return e.symlink(t,r)}static isSymlink(t,r){return e.fileExists(t,r)?t.isLink(t.lookupPath(r).node.mode):!1}static readlink(e,t){return e.readlink(t)}static realpath(e,t){return e.lookupPath(t,{follow:!0}).path}static fileExists(e,t){try{return e.lookupPath(t),!0}catch{return!1}}static mkdir(e,t){e.mkdirTree(t)}static copyRecursive(t,r,i){try{let a=t.lookupPath(r).node;if(t.isDir(a.mode)){if(r===i||i.startsWith(`${r}/`))throw new ErrnoError(28);t.mkdirTree(i);let a=t.readdir(r).filter(e=>e!==`.`&&e!==`..`);for(let s of a)e.copyRecursive(t,g$1(r,s),g$1(i,s))}else t.isLink(a.mode)?t.symlink(t.readlink(r),i):t.writeFile(i,t.readFile(r))}catch(e){let t=getEmscriptenFsError(e);throw t?Error(`Could not copy ${r} to ${i}: ${t}`,{cause:e}):e}}};FSHelpers.readFileAsText=rethrowFileSystemError(`Could not read "{path}"`)(FSHelpers.readFileAsText),FSHelpers.readFileAsBuffer=rethrowFileSystemError(`Could not read "{path}"`)(FSHelpers.readFileAsBuffer),FSHelpers.writeFile=rethrowFileSystemError(`Could not write to "{path}"`)(FSHelpers.writeFile),FSHelpers.unlink=rethrowFileSystemError(`Could not unlink "{path}"`)(FSHelpers.unlink),FSHelpers.rmdir=rethrowFileSystemError(`Could not remove directory "{path}"`)(FSHelpers.rmdir),FSHelpers.listFiles=rethrowFileSystemError(`Could not list files in "{path}"`)(FSHelpers.listFiles),FSHelpers.isDir=rethrowFileSystemError(`Could not stat "{path}"`)(FSHelpers.isDir),FSHelpers.isFile=rethrowFileSystemError(`Could not stat "{path}"`)(FSHelpers.isFile),FSHelpers.realpath=rethrowFileSystemError(`Could not stat "{path}"`)(FSHelpers.realpath),FSHelpers.fileExists=rethrowFileSystemError(`Could not stat "{path}"`)(FSHelpers.fileExists),FSHelpers.mkdir=rethrowFileSystemError(`Could not create directory "{path}"`)(FSHelpers.mkdir);const _private=/* @__PURE__ */ new WeakMap;var D$2,Y,PHPWorker=class{constructor(e,t){_(this,D$2),_(this,Y),this.absoluteUrl=``,this.documentRoot=``,this.chroot=null,x(this,D$2,/* @__PURE__ */ new Map),x(this,Y,/* @__PURE__ */ new WeakSet),this.onMessageListeners=[],_private.set(this,{monitor:t}),e&&this.__internal_setRequestHandler(e)}__internal_setRequestHandler(e){this.absoluteUrl=e.absoluteUrl,this.documentRoot=e.documentRoot,this.chroot=this.documentRoot,_private.set(this,{..._private.get(this),requestHandler:e})}__internal_getPHP(){return _private.get(this).php}__internal_getRequestHandler(){return this.getRequestHandler()}async setPrimaryPHP(e){_private.set(this,{..._private.get(this),php:e})}pathToInternalUrl(e){return this.getRequestHandler().pathToInternalUrl(e)}internalUrlToPath(e){return this.getRequestHandler().internalUrlToPath(e)}async onDownloadProgress(e){var t;return _private.get(this).monitor?.addEventListener(`progress`,e)}async mv(e,t){return _private.get(this).php.mv(e,t)}async cp(e,t){return _private.get(this).php.cp(e,t)}async rmdir(e,t){return _private.get(this).php.rmdir(e,t)}async request(e){return await this.getRequestHandler().request(e)}async requestStreamed(e){return await this.getRequestHandler().requestStreamed(e)}async run(e){let t=_private.get(this),r=t.php;if(r&&(e.usePrimaryPhp||!t.requestHandler&&!r.requestHandler))return this.registerWorkerListeners(r),await r.run(e);let{php:i,reap:a}=await this.acquirePHPInstance();try{return await i.run(e)}finally{a()}}async runStream(e){let t=_private.get(this),r=t.php;if(r&&(e.usePrimaryPhp||!t.requestHandler&&!r.requestHandler))return this.registerWorkerListeners(r),await r.runStream(e);let{php:i,reap:a}=await this.acquirePHPInstance(),s;try{s=await i.runStream(e)}catch(e){throw a(),e}return s.finished.finally(a),s}async cli(e,t){let r=_private.get(this),i=r.php;if(!r.requestHandler&&!(i!=null&&i.requestHandler)&&i)return await i.cli(e,t);let{php:a,reap:s}=await this.acquirePHPInstance(),C;try{C=await a.cli(e,t)}catch(e){throw s(),e}return C.finished.finally(s),C}chdir(e){return this.chroot=e,_private.get(this).php.chdir(e)}cwd(){return _private.get(this).php.cwd()}async acquirePHPInstance(){let{php:e,reap:t}=await this.getRequestHandler().instanceManager.acquirePHPInstance();return this.chroot!==null&&e.chdir(this.chroot),this.registerWorkerListeners(e),{php:e,reap:t}}setSapiName(e){_private.get(this).php.setSapiName(e)}mkdir(e){return _private.get(this).php.mkdir(e)}mkdirTree(e){return _private.get(this).php.mkdirTree(e)}readFileAsText(e){return _private.get(this).php.readFileAsText(e)}readFileAsBuffer(e){return _private.get(this).php.readFileAsBuffer(e)}writeFile(e,t){return _private.get(this).php.writeFile(e,t)}unlink(e){return _private.get(this).php.unlink(e)}listFiles(e,t){return _private.get(this).php.listFiles(e,t)}isDir(e){return _private.get(this).php.isDir(e)}isFile(e){return _private.get(this).php.isFile(e)}fileExists(e){return _private.get(this).php.fileExists(e)}onMessage(e){return this.onMessageListeners.push(e),async()=>{this.onMessageListeners=this.onMessageListeners.filter(t=>t!==e)}}defineConstant(e,t){_private.get(this).php.defineConstant(e,t)}addEventListener(e,t){u(this,D$2).has(e)||u(this,D$2).set(e,/* @__PURE__ */ new Set),u(this,D$2).get(e).add(t)}removeEventListener(e,t){var r;(r=u(this,D$2).get(e))==null||r.delete(t)}dispatchEvent(e){let t=u(this,D$2).get(e.type);if(!t)return;let r=[...t],i=A$2 in e&&e[A$2]===!0&&`stdin`in e&&typeof ReadableStream<`u`&&e.stdin instanceof ReadableStream;if(r.length>1&&i){let t=e.stdin;for(let i=0;i<r.length-1;i++){let[a,s]=t.tee();t=s,r[i]({...e,stdin:a})}r[r.length-1]({...e,stdin:t})}else for(let t of r)t(e)}registerWorkerListeners(e){u(this,Y).has(e)||(u(this,Y).add(e),e.addEventListener(`*`,async e=>{this.dispatchEvent(e)}),e.onMessage(async e=>{for(let t of this.onMessageListeners){let r=await t(e);if(r)return r}return``}))}async[Symbol.asyncDispose](){var e;await this.getRequestHandler(!1)?.[Symbol.asyncDispose]()}getRequestHandler(e=!0){var t;let r=_private.get(this);if(r.requestHandler)return r.requestHandler;if((t=r.php)!=null&&t.requestHandler)return this.__internal_setRequestHandler(r.php.requestHandler),r.php.requestHandler;if(e)throw Error(`PHPWorker is not connected to a request handler.`)}};D$2=/* @__PURE__ */ new WeakMap,Y=/* @__PURE__ */ new WeakMap;function isExitCode(e){return e instanceof Error&&e?.name===`ExitStatus`&&`status`in e}const RuntimeId=Symbol(`RuntimeId`),loadedRuntimes=/* @__PURE__ */ new Map;let lastRuntimeId=0;async function loadPHPRuntime(e,...t){let r=Object.assign({},...t),[i,a,s]=makePromise(),C=e.init(currentJsRuntime,{onAbort(e){s(e),T$1.error(e)},ENV:{},locateFile:e=>e,...r,noInitialRun:!0,onRuntimeInitialized(){r.onRuntimeInitialized&&r.onRuntimeInitialized(C),a()}});await i;let L=r.phpWasmAsyncMode??e.phpWasmAsyncMode;L&&(C.phpWasmAsyncMode=L);let $=++lastRuntimeId;return C.FS,C.id=$,C.originalExit=C._exit,C._exit=function(e){return C.outboundNetworkProxyServer&&(C.outboundNetworkProxyServer.close(),C.outboundNetworkProxyServer.closeAllConnections()),loadedRuntimes.delete($),C.originalExit(e)},C[RuntimeId]=$,loadedRuntimes.set($,C),$}function popLoadedRuntime(e,{dangerouslyKeepTheRuntimeInTheMap:t=!1}={}){var r;let i=loadedRuntimes.get(e);if(!i)throw Error(`Runtime with id ${e} not found`);if(t){if(!((r=process==null?void 0:{})!=null&&r.TEST))throw Error(`Cannot pop runtime in non-test environment`);return i}return loadedRuntimes.delete(e),i}const currentJsRuntime=function(){var e;return typeof process<`u`&&process.release?.name===`node`?`NODE`:typeof window<`u`?`WEB`:typeof WorkerGlobalScope<`u`&&self instanceof WorkerGlobalScope?`WORKER`:`NODE`}(),makePromise=()=>{let e=[],t=new Promise((t,r)=>{e.push(t,r)});return e.unshift(t),e},responseTexts={500:`Internal Server Error`,502:`Bad Gateway`,404:`Not Found`,403:`Forbidden`,401:`Unauthorized`,400:`Bad Request`,301:`Moved Permanently`,302:`Found`,307:`Temporary Redirect`,308:`Permanent Redirect`,204:`No Content`,201:`Created`,200:`OK`};var re,se;const le$1=class e{constructor(e,t,r,i){_(this,re),_(this,se),this.cachedParsedHeaders=null,this.cachedStdoutBytes=null,this.cachedStderrText=null;let[a,s]=e.tee();x(this,re,a),x(this,se,s),this.stdout=t,this.stderr=r,this.exitCode=i}static fromPHPResponse(t){let r=new ReadableStream({start(e){e.enqueue(t.bytes),e.close()}}),i=[];for(let[e,r]of Object.entries(t.headers))for(let t of r)i.push(`${e}: ${t}`);let a=JSON.stringify({status:t.httpStatusCode,headers:i}),s=new ReadableStream({start(e){e.enqueue(new TextEncoder().encode(a)),e.close()}}),C=new ReadableStream({start(e){t.errors.length>0&&e.enqueue(new TextEncoder().encode(t.errors)),e.close()}});return new e(s,r,C,Promise.resolve(t.exitCode))}static forHttpCode(t,r=``){return e.fromPHPResponse(PHPResponse.forHttpCode(t,r))}getHeadersStream(){return u(this,re)}async ok(){try{let e=await this.httpStatusCode;return e>=200&&e<400}catch{return!1}}get finished(){return Promise.allSettled([this.exitCode.finally(()=>{})]).then(()=>{})}get headers(){return this.getParsedHeaders().then(e=>e.headers)}get httpStatusCode(){return this.getParsedHeaders().then(e=>e.httpStatusCode).then(e=>e===void 0?this.getParsedHeaders().then(e=>e.httpStatusCode,()=>200):e).catch(()=>500)}get stdoutText(){return this.stdoutBytes.then(e=>new TextDecoder().decode(e))}get stdoutBytes(){return this.cachedStdoutBytes||=streamToBytes(this.stdout),this.cachedStdoutBytes}get stderrText(){return this.cachedStderrText||=streamToText(this.stderr),this.cachedStderrText}async getParsedHeaders(){return this.cachedParsedHeaders||=parseHeadersStream(u(this,se)),await this.cachedParsedHeaders}};re=/* @__PURE__ */ new WeakMap,se=/* @__PURE__ */ new WeakMap;let StreamedPHPResponse=le$1;async function parseHeadersStream(e){let t=await streamToText(e),r;try{r=JSON.parse(t)}catch{return{headers:{},httpStatusCode:200}}let i={};for(let e of r.headers){if(!e.includes(`: `))continue;let t=e.indexOf(`: `),r=e.substring(0,t).toLowerCase(),a=e.substring(t+2);r in i||(i[r]=[]),i[r].push(a)}return{headers:i,httpStatusCode:r.status}}async function streamToText(e){let t=e.pipeThrough(new TextDecoderStream).getReader(),r=[];for(;;){let{done:e,value:i}=await t.read();if(e)return r.join(``);i&&r.push(i)}}async function streamToBytes(e){let t=e.getReader(),r=[];for(;;){let{done:e,value:i}=await t.read();if(e){let e=r.reduce((e,t)=>e+t.byteLength,0),t=new Uint8Array(e),i=0;for(let e of r)t.set(e,i),i+=e.byteLength;return t}i&&r.push(i)}}var PHPResponse=class e{constructor(e,t,r,i=``,a=0){this.httpStatusCode=e,this.headers=t,this.bytes=r,this.exitCode=a,this.errors=i}static forHttpCode(t,r=``){return new e(t,{},new TextEncoder().encode(r||responseTexts[t]||``))}static fromRawData(t){return new e(t.httpStatusCode,t.headers,t.bytes,t.errors,t.exitCode)}static async fromStreamedResponse(t){return await t.finished,new e(await t.httpStatusCode,await t.headers,await t.stdoutBytes,await t.stderrText,await t.exitCode)}ok(){return this.httpStatusCode>=200&&this.httpStatusCode<400}toRawData(){return{headers:this.headers,bytes:this.bytes,errors:this.errors,exitCode:this.exitCode,httpStatusCode:this.httpStatusCode}}get json(){return JSON.parse(this.text)}get text(){return new TextDecoder().decode(this.bytes)}},_a;const kError=Symbol(`error`),kMessage=Symbol(`message`);var ErrorEvent2=class extends (_a=Event,_a){constructor(e,t={}){super(e),this[kError]=t.error===void 0?null:t.error,this[kMessage]=t.message===void 0?``:t.message}get error(){return this[kError]}get message(){return this[kMessage]}};Object.defineProperty(ErrorEvent2.prototype,"error",{enumerable:!0}),Object.defineProperty(ErrorEvent2.prototype,"message",{enumerable:!0});const ErrorEvent=typeof globalThis.ErrorEvent==`function`?globalThis.ErrorEvent:ErrorEvent2;var UnhandledRejectionsTarget=class extends EventTarget{constructor(){super(...arguments),this.listenersCount=0}addEventListener(e,t,r){++this.listenersCount,super.addEventListener(e,t,r)}removeEventListener(e,t,r){--this.listenersCount,super.removeEventListener(e,t,r)}hasListeners(){return this.listenersCount>0}};function improveWASMErrorReporting(e){let t=new UnhandledRejectionsTarget;for(let r in e.wasmExports)if(typeof e.wasmExports[r]==`function`){let i=e.wasmExports[r];e.wasmExports[r]=function(...r){var a;try{return i(...r)}catch(r){if(!(r instanceof Error))throw r;e.lastAsyncifyStackSource&&(r.cause=e.lastAsyncifyStackSource);let i=clarifyErrorMessage(r,e.lastAsyncifyStackSource?.stack);if(t.hasListeners()){r.message=i;let e=new ErrorEvent(`error`,{error:r});throw t.dispatchEvent(e),r}throw(!isExitCode(r)||r.status!==0)&&showCriticalErrorBox(i),r}}}return t}let functionsMaybeMissingFromAsyncify=[];function getFunctionsMaybeMissingFromAsyncify(){return functionsMaybeMissingFromAsyncify}function clarifyErrorMessage(e,t){if(e.message===`unreachable`){let r=UNREACHABLE_ERROR;t||(r+=`

This stack trace is lacking. For a better one initialize 
the PHP runtime with debug: true, e.g. loadNodeRuntime('8.1', { emscriptenOptions: { debug: true } }).

`);let i=new Set(extractPHPFunctionsFromStack(t||``)),a=e;do{for(let e of extractPHPFunctionsFromStack(a.stack||``))i.add(e);a=a.cause}while(a);functionsMaybeMissingFromAsyncify=Array.from(i);for(let e of i)r+=`    * ${e}
`;return r+=`Original error message: ${e.message}
`,r}return e.message}const UNREACHABLE_ERROR=`
"unreachable" WASM instruction executed.

The typical reason is a PHP function missing from the ASYNCIFY_ONLY
list when building PHP.wasm.

You will need to file a new issue in the WordPress Playground repository
and paste this error message there:

https://github.com/WordPress/wordpress-playground/issues/new

If you're a core developer, the typical fix is to:

* Isolate a minimal reproduction of the error
* Add a reproduction of the error to php-asyncify.spec.ts in the WordPress Playground repository
* Run 'npm run fix-asyncify'
* Commit the changes, push to the repo, release updated NPM packages

Below is a list of all the PHP functions found in the stack trace to
help with the minimal reproduction. If they're all already listed in
the Dockerfile, you'll need to trigger this error again with long stack
traces enabled. In node.js, you can do it using the --stack-trace-limit=100
CLI option: 

`,redBg=`\x1B[41m`,bold=`\x1B[1m`,reset=`\x1B[0m`,eol=`\x1B[K`;let logged=!1;function showCriticalErrorBox(e){if(!logged&&(logged=!0,!(e!=null&&e.trim().startsWith(`Program terminated with exit`)))){T$1.log(`${redBg}
${eol}
${bold}  WASM ERROR${reset}${redBg}`);for(let t of e.split(`
`))T$1.log(`${eol}  ${t} `);T$1.log(`${reset}`)}}function extractPHPFunctionsFromStack(e){try{let t=e.split(`
`).slice(1).map(e=>{let t=e.trim().substring(3).split(` `);return{fn:t.length>=2?t[0]:`<unknown>`,isWasm:e.includes(`wasm:/`)}}).filter(({fn:e,isWasm:t})=>t&&!e.startsWith(`dynCall_`)&&!e.startsWith(`invoke_`)).map(({fn:e})=>e);return Array.from(new Set(t))}catch{return[]}}const STRING=`string`,NUMBER=`number`,__private__dont__use=Symbol(`__private__dont__use`);var PHPExecutionFailureError=class extends Error{constructor(e,t,r){super(e),this.response=t,this.source=r}},MountStillActiveError=class extends Error{constructor(e){super(`The filesystem could not be flushed and remains mounted.`,{cause:e}),this.name=`MountStillActiveError`}};const PHP_INI_PATH=`/internal/shared/php.ini`,AUTO_PREPEND_SCRIPT=`/internal/shared/auto_prepend_file.php`,OPCACHE_FILE_FOLDER=`/internal/shared/opcache`;var Q,z,G$1,j$1,J,W,K,ne,k$2,y$1,me$1,Ee,xe,Se$1,ke,Fe,Re$1,be$1,He,ye$1,Te,ge$1,Pe$1,PHP=class{constructor(e){_(this,y$1),_(this,Q),_(this,z,!1),_(this,G$1,null),_(this,j$1,/* @__PURE__ */ new Map([[`*`,/* @__PURE__ */ new Set]])),_(this,J,[]),_(this,W,{}),_(this,K),_(this,ne,/* @__PURE__ */ new Map),_(this,k$2,{enabled:!1,recreateRuntime:()=>0,needsRotating:!1,maxRequests:400,requestsMade:0}),this.semaphore=new v$2({concurrency:1}),e!==void 0&&this.initializeRuntime(e),this.addEventListener(`request.error`,e=>{e.source===`php-wasm`&&(u(this,k$2).needsRotating=!0)})}addEventListener(e,t){u(this,j$1).has(e)||u(this,j$1).set(e,/* @__PURE__ */ new Set),u(this,j$1).get(e).add(t)}removeEventListener(e,t){var r;(r=u(this,j$1).get(e))==null||r.delete(t)}dispatchEvent(e){let t=[...u(this,j$1).get(e.type)||[],...u(this,j$1).get(`*`)||[]];if(t.length===0)return;let r=A$2 in e&&e[A$2]===!0&&`stdin`in e&&typeof ReadableStream<`u`&&e.stdin instanceof ReadableStream;if(t.length>1&&r){let r=e.stdin;for(let i=0;i<t.length-1;i++){let[a,s]=r.tee();r=s,t[i]({...e,stdin:a})}t[t.length-1]({...e,stdin:r})}else for(let r of t)r(e)}onMessage(e){return u(this,J).push(e),async()=>{x(this,J,u(this,J).filter(t=>t!==e))}}async setSpawnHandler(handler){typeof handler==`string`&&(handler=S$3(eval(handler))),x(this,K,handler)}setCommandSpawnHandler(e,t){u(this,ne).set(e,t)}get absoluteUrl(){return this.requestHandler.absoluteUrl}get documentRoot(){return this.requestHandler.documentRoot}pathToInternalUrl(e){return this.requestHandler.pathToInternalUrl(e)}internalUrlToPath(e){return this.requestHandler.internalUrlToPath(e)}initializeRuntime(e){if(this[__private__dont__use])throw Error(`PHP runtime already initialized.`);let t=popLoadedRuntime(e);if(!t)throw Error(`Invalid PHP runtime id.`);if(this[__private__dont__use]=t,t.spawnProcess=(e,t,r)=>v$1(this,y$1,me$1).call(this,e,t,r),this[__private__dont__use].ccall(`wasm_set_phpini_path`,null,[`string`],[PHP_INI_PATH]),!this.fileExists(PHP_INI_PATH)){let e=[`opcache.enable = 1`,`opcache.enable_cli = 1`,`opcache.jit = 0`,`opcache.interned_strings_buffer = 8`,`opcache.max_accelerated_files = 1000`,`opcache.memory_consumption = 64`,`opcache.max_wasted_percentage = 5`,`opcache.file_cache = `+OPCACHE_FILE_FOLDER,`opcache.file_cache_only = 1`,`opcache.file_cache_consistency_checks = 1`];this.fileExists(OPCACHE_FILE_FOLDER)||this.mkdir(OPCACHE_FILE_FOLDER),this.writeFile(PHP_INI_PATH,[`auto_prepend_file=`+AUTO_PREPEND_SCRIPT,`memory_limit=256M`,`ignore_repeated_errors = 1`,`error_reporting = E_ALL`,`display_errors = 1`,`html_errors = 1`,`display_startup_errors = On`,`log_errors = 1`,`always_populate_raw_post_data = -1`,`upload_max_filesize = 2000M`,`post_max_size = 2000M`,`allow_url_fopen = On`,`allow_url_include = Off`,`session.save_path = /home/web_user`,`implicit_flush = 1`,`output_buffering = 0`,`max_execution_time = 0`,`max_input_time = -1`,...e].join(`
`))}this.fileExists(AUTO_PREPEND_SCRIPT)||this.writeFile(AUTO_PREPEND_SCRIPT,`<?php
				// Define constants set via defineConstant() calls
				if(file_exists('/internal/shared/consts.json')) {
					$consts = json_decode(file_get_contents('/internal/shared/consts.json'), true);
					foreach ($consts as $const => $value) {
						if (!defined($const) && is_scalar($value)) {
							define($const, $value);
						}
					}
				}
				// Preload all the files from /internal/shared/preload
				foreach (glob('/internal/shared/preload/*.php') as $file) {
					require_once $file;
				}
				`),t.onMessage=async e=>{for(let t of u(this,J)){let r=await t(e);if(r)return r}return``},x(this,G$1,improveWASMErrorReporting(t)),this.dispatchEvent({type:`runtime.initialized`})}async setSapiName(e){if(this[__private__dont__use].ccall(`wasm_set_sapi_name`,NUMBER,[STRING],[e])!==0)throw Error(`Could not set SAPI name. This can only be done before the PHP WASM module is initialized.Did you already dispatch any requests?`);x(this,Q,e)}chdir(e){this[__private__dont__use].FS.chdir(e)}cwd(){return this[__private__dont__use].FS.cwd()}chmod(e,t){this[__private__dont__use].FS.chmod(e,t)}async request(e){if(T$1.debug(`PHP.request() is deprecated. Please use new PHPRequestHandler() instead.`),!this.requestHandler)throw Error(`No request handler available.`);return this.requestHandler.request(e)}async run(e){let t=await this.runStream(e),r=await PHPResponse.fromStreamedResponse(t);if(r.exitCode!==0)throw new PHPExecutionFailureError(`PHP.run() failed with exit code ${r.exitCode}. 

=== Stdout ===
 ${r.text}

=== Stderr ===
 ${r.errors}`,r,`request`);return r}async runStream(e){let t=await this.semaphore.acquire(),r,i=v$1(this,y$1,Pe$1).call(this,async()=>{if(u(this,z)||(await this[__private__dont__use].ccall(`php_wasm_init`,null,[],[],{isAsync:!0}),x(this,z,!0)),e.scriptPath&&!this.fileExists(e.scriptPath))throw Error(`The script path "${e.scriptPath}" does not exist.`);v$1(this,y$1,xe).call(this,e.relativeUri||``),v$1(this,y$1,Re$1).call(this,e.method||`GET`);let t=normalizeHeaders(e.headers||{}),i=t.host||`example.com:443`,a=v$1(this,y$1,Fe).call(this,i,e.protocol||`http`);if(v$1(this,y$1,Se$1).call(this,i),v$1(this,y$1,ke).call(this,a),v$1(this,y$1,be$1).call(this,t),e.body&&(r=v$1(this,y$1,He).call(this,e.body)),typeof e.code==`string`)this.writeFile(`/internal/eval.php`,e.code),v$1(this,y$1,ye$1).call(this,`/internal/eval.php`);else if(typeof e.scriptPath==`string`)v$1(this,y$1,ye$1).call(this,e.scriptPath||``);else throw TypeError("The request object must have either a `code` or a `scriptPath` property.");let s=v$1(this,y$1,Ee).call(this,e.$_SERVER,t,a);for(let e in s)v$1(this,y$1,Te).call(this,e,s[e]);let C=e.env||{};for(let e in C)v$1(this,y$1,ge$1).call(this,e,C[e]);return await this[__private__dont__use].ccall(`wasm_sapi_handle_request`,NUMBER,[],[],{async:!0})}),a=()=>{if(r)try{this[__private__dont__use].free(r)}catch(e){T$1.error(e)}t(),this.dispatchEvent({type:`request.end`})};return i.then(e=>(e.finished.finally(a),e),e=>{try{a()}catch{}finally{throw e}})}defineConstant(e,t){let r={};try{r=JSON.parse(this.fileExists(`/internal/shared/consts.json`)&&this.readFileAsText(`/internal/shared/consts.json`)||`{}`)}catch{}this.writeFile(`/internal/shared/consts.json`,JSON.stringify({...r,[e]:t}))}mkdir(e){let t=FSHelpers.mkdir(this[__private__dont__use].FS,e);return this.dispatchEvent({type:`filesystem.write`}),t}mkdirTree(e){return FSHelpers.mkdir(this[__private__dont__use].FS,e)}readFileAsText(e){return FSHelpers.readFileAsText(this[__private__dont__use].FS,e)}readFileAsBuffer(e){return FSHelpers.readFileAsBuffer(this[__private__dont__use].FS,e)}writeFile(e,t){let r=FSHelpers.writeFile(this[__private__dont__use].FS,e,t);return this.dispatchEvent({type:`filesystem.write`}),r}unlink(e){let t=FSHelpers.unlink(this[__private__dont__use].FS,e);return this.dispatchEvent({type:`filesystem.write`}),t}mv(e,t){let r=FSHelpers.mv(this[__private__dont__use].FS,e,t);return this.dispatchEvent({type:`filesystem.write`}),r}cp(e,t){let r=FSHelpers.copyRecursive(this[__private__dont__use].FS,e,t);return this.dispatchEvent({type:`filesystem.write`}),r}rmdir(e,t={recursive:!0}){let r=FSHelpers.rmdir(this[__private__dont__use].FS,e,t);return this.dispatchEvent({type:`filesystem.write`}),r}listFiles(e,t={prependPath:!1}){return FSHelpers.listFiles(this[__private__dont__use].FS,e,t)}isDir(e){return FSHelpers.isDir(this[__private__dont__use].FS,e)}isFile(e){return FSHelpers.isFile(this[__private__dont__use].FS,e)}symlink(e,t){return FSHelpers.symlink(this[__private__dont__use].FS,e,t)}isSymlink(e){return FSHelpers.isSymlink(this[__private__dont__use].FS,e)}readlink(e){return FSHelpers.readlink(this[__private__dont__use].FS,e)}realpath(e){return FSHelpers.realpath(this[__private__dont__use].FS,e)}fileExists(e){return FSHelpers.fileExists(this[__private__dont__use].FS,e)}enableRuntimeRotation(e){x(this,k$2,{...u(this,k$2),enabled:!0,recreateRuntime:e.recreateRuntime,maxRequests:e.maxRequests??400})}async rotateRuntime(){if(!u(this,k$2).enabled)throw Error(`Runtime rotation is not enabled. Call enableRuntimeRotation() first.`);await this.hotSwapPHPRuntime(await u(this,k$2).recreateRuntime()),u(this,k$2).requestsMade=0,u(this,k$2).needsRotating=!1}async hotSwapPHPRuntime(e){let t=this[__private__dont__use].FS,r=this.listFiles(`/`).map(e=>`/${e}`),i=t.cwd();t.chdir(`/`);let a=Object.entries(u(this,W)).map(([e,r])=>({mountHandler:r.mountHandler,mountPointSnapshot:snapshotMountPoint(t,e),vfsPath:e})),s=Object.values(u(this,W)).reverse();for(let e of s)await e.unmount();try{this.exit()}catch{}this.initializeRuntime(e),u(this,Q)&&this.setSapiName(u(this,Q));let C=this[__private__dont__use].FS;for(let e of r)e&&e!==`/request`&&copyMEMFSNodes(t,C,e);for(let{mountHandler:e,mountPointSnapshot:t,vfsPath:r}of a)try{await this.mount(r,e)}catch(i){if(isMissingMountSourceError(i)){restoreMountPointSnapshot(C,r,t);continue}if(!isMissingMountTargetPathError(i))throw i;this.mkdir(r),await this.mount(r,e)}try{C.chdir(i)}catch(e){throw Error(`Failed to restore CWD to ${i} after PHP runtime rotation.`,{cause:e})}}async mount(e,t){let r=await t(this,this[__private__dont__use].FS,e),i={mountHandler:t,unmount:async()=>{try{await r()}catch(t){throw t instanceof MountStillActiveError||delete u(this,W)[e],t}delete u(this,W)[e]}};return u(this,W)[e]=i,async()=>{let r=u(this,W)[e];r?.mountHandler===t&&await r.unmount()}}async cli(e,t={}){if(F$2(e[0]??``)!==`php`)return this.subProcess(e,t);u(this,z)&&(u(this,k$2).needsRotating=!0);let r=await this.semaphore.acquire();return await v$1(this,y$1,Pe$1).call(this,()=>{let r=t.env||{};for(let[e,t]of Object.entries(r))v$1(this,y$1,ge$1).call(this,e,t);e=[e[0],`-c`,PHP_INI_PATH,...e.slice(1)];for(let t of e)this[__private__dont__use].ccall(`wasm_add_cli_arg`,null,[STRING],[t]);return this[__private__dont__use].ccall(`run_cli`,null,[],[],{async:!0})}).then(e=>(e.exitCode.finally(r),e)).finally(()=>{u(this,k$2).needsRotating=!0})}async subProcess(e,t={}){let r=v$1(this,y$1,me$1).call(this,e[0],e.slice(1),{env:t.env,cwd:t.cwd??this.cwd()}),i=await createInvertedReadableStream();r.on(`error`,e=>{safeStreamError$1(i.controller,e)});let a=e=>{try{i.controller.enqueue(e)}catch{r.stderr.off(`data`,a)}};r.stderr.on(`data`,a);let s=await createInvertedReadableStream(),C=e=>{try{s.controller.enqueue(e)}catch{r.stdout.off(`data`,C)}};return r.stdout.on(`data`,C),r.on(`exit`,()=>{setTimeout(()=>{try{i.controller.close()}catch{}try{s.controller.close()}catch{}},0)}),new StreamedPHPResponse(new ReadableStream({start(e){e.close()}}),s.stream,i.stream,new Promise(e=>{r.on(`exit`,t=>{e(t)})}))}setSkipShebang(e){this[__private__dont__use].ccall(`wasm_set_skip_shebang`,null,[NUMBER],[+!!e])}exit(e=0){this.dispatchEvent({type:`runtime.beforeExit`});try{this[__private__dont__use]._exit(e)}catch{}x(this,z,!1),x(this,G$1,null),this[__private__dont__use]&&(delete this[__private__dont__use].onMessage,delete this[__private__dont__use])}[Symbol.dispose](){this.exit(0)}};Q=/* @__PURE__ */ new WeakMap,z=/* @__PURE__ */ new WeakMap,G$1=/* @__PURE__ */ new WeakMap,j$1=/* @__PURE__ */ new WeakMap,J=/* @__PURE__ */ new WeakMap,W=/* @__PURE__ */ new WeakMap,K=/* @__PURE__ */ new WeakMap,ne=/* @__PURE__ */ new WeakMap,k$2=/* @__PURE__ */ new WeakMap,y$1=/* @__PURE__ */ new WeakSet,me$1=function(e,t=[],r={}){let i=Array.isArray(e)?e:t.length?[e,...t]:x$1(e),a=i[0]&&u(this,ne).get(F$2(i[0]));if(a)return a(i[0],i.slice(1),r);if(u(this,K))return u(this,K).call(this,e,t,r);let s=/* @__PURE__ */ Error(`popen(), proc_open() are unsupported on this PHP instance. Call php.setSpawnHandler()
			and provide a callback to handle spawning processes, or disable popen(), proc_open() via php.ini.`);throw s.code=`SPAWN_UNSUPPORTED`,s},Ee=function(e,t,r){let i={...e||{}};i.HTTPS=i.HTTPS||r===443?`on`:`off`;for(let e in t){let r=`HTTP_`;[`content-type`,`content-length`].includes(e.toLowerCase())&&(r=``),i[`${r}${e.toUpperCase().replace(/-/g,`_`)}`]=t[e]}return i},xe=function(e){this[__private__dont__use].ccall(`wasm_set_request_uri`,null,[STRING],[e]);let t=``;e.includes(`?`)&&(t=e.substring(e.indexOf(`?`)+1)),this[__private__dont__use].ccall(`wasm_set_query_string`,null,[STRING],[t])},Se$1=function(e){this[__private__dont__use].ccall(`wasm_set_request_host`,null,[STRING],[e])},ke=function(e){this[__private__dont__use].ccall(`wasm_set_request_port`,null,[NUMBER],[e])},Fe=function(e,t){let r;try{r=parseInt(new URL(e).port,10)}catch{}return(!r||isNaN(r)||r===80)&&(r=t===`https`?443:80),r},Re$1=function(e){this[__private__dont__use].ccall(`wasm_set_request_method`,null,[STRING],[e])},be$1=function(e){e.cookie&&this[__private__dont__use].ccall(`wasm_set_cookies`,null,[STRING],[e.cookie]),e[`content-type`]&&this[__private__dont__use].ccall(`wasm_set_content_type`,null,[STRING],[e[`content-type`]]),e[`content-length`]&&this[__private__dont__use].ccall(`wasm_set_content_length`,null,[NUMBER],[parseInt(e[`content-length`],10)])},He=function(e){let t,r;typeof e==`string`?(T$1.warn(`Passing a string as the request body is deprecated. Please use a Uint8Array instead. See https://github.com/WordPress/wordpress-playground/issues/997 for more details`),r=this[__private__dont__use].lengthBytesUTF8(e),t=r+1):(r=e.byteLength,t=e.byteLength);let i=this[__private__dont__use].malloc(t);if(!i)throw Error(`Could not allocate memory for the request body.`);return typeof e==`string`?this[__private__dont__use].stringToUTF8(e,i,t+1):this[__private__dont__use].HEAPU8.set(e,i),this[__private__dont__use].ccall(`wasm_set_request_body`,null,[NUMBER],[i]),this[__private__dont__use].ccall(`wasm_set_content_length`,null,[NUMBER],[r]),i},ye$1=function(e){this[__private__dont__use].ccall(`wasm_set_path_translated`,null,[STRING],[e])},Te=function(e,t){this[__private__dont__use].ccall(`wasm_add_SERVER_entry`,null,[STRING,STRING],[e,t])},ge$1=function(e,t){this[__private__dont__use].ccall(`wasm_add_ENV_entry`,null,[STRING,STRING],[e,t])},Pe$1=async function(e){u(this,k$2).enabled&&u(this,k$2).needsRotating&&await this.rotateRuntime(),++u(this,k$2).requestsMade,u(this,k$2).requestsMade>=u(this,k$2).maxRequests&&(u(this,k$2).needsRotating=!0);let t=this[__private__dont__use],r=await createInvertedReadableStream();t.onHeaders=e=>{L||i||r.controller.enqueue(e.slice())};let i=!1,a=()=>{i||(i=!0,r.controller.close())},s=await createInvertedReadableStream();t.onStdout=e=>{a(),!L&&s.controller.enqueue(e.slice())};let C=await createInvertedReadableStream();t.onStderr=e=>{L||C.controller.enqueue(e.slice())};let L=!1,$,ue=(async()=>{var t;try{return await Promise.race([e(),new Promise((e,t)=>{var r;$=e=>{isExitCode(e.error)||t(e.error)},(r=u(this,G$1))==null||r.addEventListener(`error`,$,{once:!0})})])}catch(e){if(isExitCode(e))return e.status;safeStreamError$1(s.controller,e),safeStreamError$1(C.controller,e),safeStreamError$1(r.controller,e),L=!0;for(let e in this)typeof this[e]==`function`&&(this[e]=()=>{throw Error(`PHP runtime has crashed – see the earlier error for details.`)});throw this.functionsMaybeMissingFromAsyncify=getFunctionsMaybeMissingFromAsyncify(),e}finally{L||=(safeStreamClose$1(s.controller),safeStreamClose$1(C.controller),a(),!0),(t=u(this,G$1))==null||t.removeEventListener(`error`,$)}})().then(e=>(e!==0&&this.dispatchEvent({type:`request.error`,error:/* @__PURE__ */ Error(`PHP.run() failed with exit code ${e}.`),source:`php-wasm`}),e),e=>{let t=e.source??`php-wasm`;throw this.dispatchEvent({type:`request.error`,error:e,source:t}),e});return new StreamedPHPResponse(r.stream,s.stream,C.stream,ue)};function normalizeHeaders(e){let t={};for(let r in e)t[r.toLowerCase()]=e[r];return t}function copyMEMFSNodes(e,t,r){if(getNodeType(e,r)!==`memfs`||![`memfs`,`missing`].includes(getNodeType(t,r)))return;let i=e.lookupPath(r,{follow:!1});if(e.isLink(i.node.mode)){let i=e.readlink(r);t.symlink(i,r);return}if(!e.isDir(i.node.mode)){t.writeFile(r,e.readFile(r));return}t.mkdirTree(r);let a=e.readdir(r).filter(e=>e!==`.`&&e!==`..`);for(let i of a)copyMEMFSNodes(e,t,g$1(r,i))}function snapshotMountPoint(e,t){try{let r=e.lookupPath(t,{follow:!1});return e.isLink(r.node.mode)?{kind:`symlink`,target:e.readlink(t)}:e.isDir(r.node.mode)?{kind:`directory`}:{kind:`file`}}catch{return}}function restoreMountPointSnapshot(e,t,r){if(r&&getNodeType(e,t)===`missing`){if(r.kind===`directory`){e.mkdirTree(t);return}e.mkdirTree(W$1(t)),r.kind===`symlink`?e.symlink(r.target,t):e.writeFile(t,/* @__PURE__ */ new Uint8Array)}}function isMissingMountSourceError(e){return e.phpWasmMountSourceMissing===!0}function isMissingMountTargetPathError(e){return e.errno===44}async function createInvertedReadableStream(e={}){let t,r=new Promise(e=>{t=e});return{stream:new ReadableStream({...e,start(r){if(t(r),e.start)return e.start(r)}}),controller:await r}}function safeStreamError$1(e,t){try{e.error(t)}catch{}}function safeStreamClose$1(e){try{e.close()}catch{}}const getNodeType=(e,t)=>{try{return`contents`in e.lookupPath(t,{follow:!0}).node?`memfs`:`not-memfs`}catch{return`missing`}};async function getPhpIniEntries(e,t,r=PHP_INI_PATH){let i=(0,import_ini.parse)(await e.readFileAsText(r));if(t===void 0)return i;let a={};for(let e of t)a[e]=i[e];return a}async function setPhpIniEntries(e,t,r=PHP_INI_PATH){let i=(0,import_ini.parse)(await e.readFileAsText(r));for(let[e,r]of Object.entries(t))r==null?delete i[e]:i[e]=r;await e.writeFile(r,(0,import_ini.stringify)(i))}async function withPHPIniValues(e,t,r){let i=await e.readFileAsText(PHP_INI_PATH);try{return await setPhpIniEntries(e,t),await r()}finally{await e.writeFile(PHP_INI_PATH,i)}}async function printDebugDetails(e,t){t&&printResponseDebugDetails(await PHPResponse.fromStreamedResponse(t)),await prettyPrintFullStackTrace(e)}async function prettyPrintFullStackTrace(e){let t=e,r=!0;for(;t;)r||process.stderr.write(`
Caused by:

`),process.stderr.write(t.originalErrorClassName??t.name),process.stderr.write(`: `+t.message+`
`),process.stderr.write((t.stack+``).split(`
`).slice(1).join(`
`)),process.stderr.write(`
`),t.response&&printResponseDebugDetails(t.response),t.phpLogs&&(process.stderr.write(`

==== PHP error log ====

`),process.stderr.write(t.phpLogs)),t=t.cause,r=!1;process.stderr.write(`
`)}function describeError(e,t=/* @__PURE__ */ new WeakSet,r=0,i={}){return r>10?`[Max error cause depth exceeded]`:e instanceof Error?e.message?e.message:describeErrorObject(e,t,r,{...i,suppressGenericErrorName:!0}):e&&typeof e==`object`?describeErrorObject(e,t,r,i):String(e)}function describeErrorObject(e,t,r,i={}){if(t.has(e))return`[Circular error cause]`;t.add(e);let a=[];if(e.name&&!(i.suppressGenericErrorName&&e.name===`Error`)&&a.push(String(e.name)),e.message&&a.push(String(e.message)),e.errno!==void 0&&a.push(`errno: ${e.errno}`),e.code!==void 0&&a.push(`code: ${e.code}`),e.cause&&a.push(`caused by: ${describeError(e.cause,t,r+1,i)}`),a.length>0)return a.join(` — `);if(typeof e.stack==`string`)return e.stack;try{return JSON.stringify(e)}catch{return String(e)}}function printResponseDebugDetails(e){process.stderr.write(`
    exitCode=${e.exitCode} httpStatusCode=${e.httpStatusCode} `);let t=e.headers&&Object.keys(e.headers).length>0;t||process.stderr.write(`responseHeaders=(empty) `),e.text||process.stderr.write(`stdout=(empty) `),e.errors||process.stderr.write(`stderr=(empty) `),process.stderr.write(`
`),t&&process.stderr.write(`
==== PHP response headers ====

${JSON.stringify(e.headers,null,2)}

`),e.text&&(process.stderr.write(`
==== PHP stdout ====

`),process.stderr.write(e.text)),e.errors&&(process.stderr.write(`
==== PHP stderr ====

`),process.stderr.write(e.errors)),process.stderr.write(`
`)}var HttpCookieStore=class{constructor(){this.cookies={}}rememberCookiesFromResponseHeaders(e){if(e!=null&&e[`set-cookie`])for(let t of e[`set-cookie`])try{if(!t.includes(`=`))continue;let e=t.indexOf(`=`),r=t.substring(0,e),i=t.substring(e+1).split(`;`)[0];this.cookies[r]=i}catch(e){T$1.error(e)}}getCookieRequestHeader(){let e=[];for(let t in this.cookies)e.push(`${t}=${this.cookies[t]}`);return e.join(`; `)}};function streamReadFileFromPHP(e,t){return new ReadableStream({async pull(r){let i=await e.readFileAsBuffer(t);r.enqueue(i),r.close()}})}async function*iteratePhpFiles(e,t,{relativePaths:r=!0,pathPrefix:i,exceptPaths:a=[]}={}){t=c$1(t);let s=[t];for(;s.length;){let C=s.pop();if(!C)return;let L=await e.listFiles(C);for(let $ of L){let L=`${C}/${$}`;a.includes(L.substring(t.length+1))||(await e.isDir(L)?s.push(L):yield new E(streamReadFileFromPHP(e,L),r?g$1(i||``,L.substring(t.length+1)):L))}}}function writeFilesStreamToPhp(e,t){return new WritableStream({async write(r){let i=g$1(t,r.name);r.type===`directory`?await e.mkdir(i):(await e.mkdir(W$1(i)),await e.writeFile(i,new Uint8Array(await r.arrayBuffer())))}})}var SinglePHPInstanceManager=class{constructor(e){if(this.isAcquired=!1,!e.php&&!e.phpFactory)throw Error(`SinglePHPInstanceManager requires either php or phpFactory`);this.php=e.php,this.phpFactory=e.phpFactory}async getPrimaryPhp(){return this.php?this.php:(this.phpPromise||=this.phpFactory().then(e=>(this.php=e,this.phpPromise=void 0,e)),this.phpPromise)}async acquirePHPInstance(){if(this.isAcquired)throw Error(`The PHP instance already acquired. SinglePHPInstanceManager cannot spawn another PHP instance since, by definition, it only manages a single PHP instance.`);let e=await this.getPrimaryPhp();return this.isAcquired=!0,{php:e,reap:()=>{this.isAcquired=!1}}}async[Symbol.asyncDispose](){this.php&&this.php.exit()}},MaxPhpInstancesError=class extends Error{constructor(e){super(`Requested more concurrent PHP instances than the limit (${e}).`),this.name=this.constructor.name}},PHPProcessManager=class{constructor(e){this.instances=[],this.idleInstances=[],this.maxPhpInstances=e?.maxPhpInstances??2,this.phpFactory=e?.phpFactory,this.semaphore=new v$2({concurrency:this.maxPhpInstances,timeout:e?.timeout||3e4})}async getPrimaryPhp(){if(this.instances.length>0)return this.instances[0];this.primaryPhpPromise||=this.spawnInstance(!0);try{return await this.primaryPhpPromise}finally{this.primaryPhpPromise=void 0}}async acquirePHPInstance(){let e;try{e=await this.semaphore.acquire()}catch(e){throw e instanceof E$1?new MaxPhpInstancesError(this.maxPhpInstances):e}let t=await this.getOrSpawnInstance();return{php:t,reap:()=>{this.idleInstances.push(t),e()}}}async getOrSpawnInstance(){return this.instances.length===0&&await this.getPrimaryPhp(),this.idleInstances.length===0&&await this.spawnInstance(!1),this.idleInstances.pop()}async spawnInstance(e){if(!this.phpFactory)throw Error(`phpFactory must be set before spawning instances.`);let t=await this.phpFactory({isPrimary:e});return this.instances.push(t),this.idleInstances.push(t),t}async[Symbol.asyncDispose](){for(let e of this.instances)e.exit();this.instances=[],this.idleInstances=[]}};const PHPNextVersion=`next`,SupportedPHPVersions=[`8.5`,`8.4`,`8.3`,`8.2`,`8.1`,`8.0`,`7.4`],LatestSupportedPHPVersion=SupportedPHPVersions[0],SupportedPHPVersionsList=SupportedPHPVersions,LegacyPHPVersions=[`5.2`];function isPHPNextVersion(e){return e===PHPNextVersion}function isLegacyPHPVersion(e){return LegacyPHPVersions.includes(e??``)}const AllPHPVersions=[PHPNextVersion,...SupportedPHPVersions,...LegacyPHPVersions],LEGACY_PHP_INI_PATH=`/internal/shared/php.ini`,LEGACY_PHP_INI_CONTENT=[`auto_prepend_file=/internal/shared/auto_prepend_file.php`,`memory_limit=256M`,`ignore_repeated_errors = 1`,`error_reporting = E_ALL`,`display_errors = 1`,`html_errors = 1`,`display_startup_errors = On`,`log_errors = 1`,`always_populate_raw_post_data = -1`,`upload_max_filesize = 2000M`,`post_max_size = 2000M`,`allow_url_fopen = On`,`allow_url_include = Off`,`session.save_path = /home/web_user`,`implicit_flush = 1`,`output_buffering = 0`,`max_execution_time = 0`,`max_input_time = -1`,`disable_functions = ini_get_all`,`opcache.enable = 0`,`opcache.enable_cli = 0`].join(`
`);function createLegacyPhpIniPreRunStep(){return e=>{e.FS.mkdirTree(`/internal/shared`),e.FS.writeFile(LEGACY_PHP_INI_PATH,LEGACY_PHP_INI_CONTENT)}}const DEFAULT_BASE_URL=`http://example.com`;function toRelativeUrl(e){return e.origin===`null`?e.toString():e.toString().substring(e.origin.length)}function removePathPrefix(e,t){return!t||!e.startsWith(t)?e:e.substring(t.length)}function ensurePathPrefix(e,t){return!t||e.startsWith(t)?e:t+e}async function encodeAsMultipart(e){let t=`----${Math.random().toString(36).slice(2)}`,r=`multipart/form-data; boundary=${t}`,i=new TextEncoder,a=[];for(let[r,i]of Object.entries(e))a.push(`--${t}\r
`),a.push(`Content-Disposition: form-data; name="${r}"`),i instanceof File&&a.push(`; filename="${i.name}"`),a.push(`\r
`),i instanceof File&&(a.push(`Content-Type: application/octet-stream`),a.push(`\r
`)),a.push(`\r
`),i instanceof File?a.push(await fileToUint8Array(i)):a.push(i),a.push(`\r
`);a.push(`--${t}--\r
`);let s=a.reduce((e,t)=>e+t.length,0),C=new Uint8Array(s),L=0;for(let e of a)C.set(typeof e==`string`?i.encode(e):e,L),L+=e.length;return{bytes:C,contentType:r}}function fileToUint8Array(e){return e.arrayBuffer().then(e=>new Uint8Array(e))}const _default=`application/octet-stream`,asx=`video/x-ms-asf`,atom=`application/atom+xml`,avi=`video/x-msvideo`,avif=`image/avif`,bin=`application/octet-stream`,bmp=`image/x-ms-bmp`,cco=`application/x-cocoa`,cjs=`application/javascript`,css=`text/css`,data=`application/octet-stream`,deb=`application/octet-stream`,der=`application/x-x509-ca-cert`,dmg=`application/octet-stream`,doc$1=`application/msword`,docx=`application/vnd.openxmlformats-officedocument.wordprocessingml.document`,eot=`application/vnd.ms-fontobject`,flv=`video/x-flv`,gif=`image/gif`,gz=`application/gzip`,hqx=`application/mac-binhex40`,htc=`text/x-component`,html=`text/html`,ico=`image/x-icon`,iso=`application/octet-stream`,jad=`text/vnd.sun.j2me.app-descriptor`,jar=`application/java-archive`,jardiff=`application/x-java-archive-diff`,jng=`image/x-jng`,jnlp=`application/x-java-jnlp-file`,jpg=`image/jpeg`,jpeg=`image/jpeg`,js=`application/javascript`,json=`application/json`,kml=`application/vnd.google-earth.kml+xml`,kmz=`application/vnd.google-earth.kmz`,m3u8=`application/vnd.apple.mpegurl`,m4a=`audio/x-m4a`,m4v=`video/x-m4v`,md=`text/plain`,mid=`audio/midi`,mjs=`application/javascript`,mml=`text/mathml`,mng=`video/x-mng`,mov=`video/quicktime`,mp3=`audio/mpeg`,mp4=`video/mp4`,mpeg=`video/mpeg`,msi=`application/octet-stream`,odg=`application/vnd.oasis.opendocument.graphics`,odp=`application/vnd.oasis.opendocument.presentation`,ods=`application/vnd.oasis.opendocument.spreadsheet`,odt=`application/vnd.oasis.opendocument.text`,ogg=`audio/ogg`,otf=`font/otf`,pdf=`application/pdf`,pl=`application/x-perl`,png=`image/png`,ppt=`application/vnd.ms-powerpoint`,pptx=`application/vnd.openxmlformats-officedocument.presentationml.presentation`,prc=`application/x-pilot`,ps=`application/postscript`,ra=`audio/x-realaudio`,rar=`application/x-rar-compressed`,rpm=`application/x-redhat-package-manager`,rss=`application/rss+xml`,rtf=`application/rtf`,run=`application/x-makeself`,sea=`application/x-sea`,sit=`application/x-stuffit`,svg=`image/svg+xml`,swf=`application/x-shockwave-flash`,tcl=`application/x-tcl`,tar=`application/x-tar`,tif=`image/tiff`,ts=`video/mp2t`,ttf=`font/ttf`,txt=`text/plain`,wasm=`application/wasm`,wbmp=`image/vnd.wap.wbmp`,webm=`video/webm`,webp=`image/webp`,wml=`text/vnd.wap.wml`,wmlc=`application/vnd.wap.wmlc`,wmv=`video/x-ms-wmv`,woff=`font/woff`,woff2=`font/woff2`,xhtml=`application/xhtml+xml`,xls=`application/vnd.ms-excel`,xlsx=`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`,xml=`text/xml`,xpi=`application/x-xpinstall`,xspf=`application/xspf+xml`,zip=`application/zip`,mimeTypes={_default,"3gpp":`video/3gpp`,"7z":`application/x-7z-compressed`,asx,atom,avi,avif,bin,bmp,cco,cjs,css,data,deb,der,dmg,doc:doc$1,docx,eot,flv,gif,gz,hqx,htc,html,ico,iso,jad,jar,jardiff,jng,jnlp,jpg,jpeg,js,json,kml,kmz,m3u8,m4a,m4v,md,mid,mjs,mml,mng,mov,mp3,mp4,mpeg,msi,odg,odp,ods,odt,ogg,otf,pdf,pl,png,ppt,pptx,prc,ps,ra,rar,rpm,rss,rtf,run,sea,sit,svg,swf,tcl,tar,tif,ts,ttf,txt,wasm,wbmp,webm,webp,wml,wmlc,wmv,woff,woff2,xhtml,xls,xlsx,xml,xpi,xspf,zip};var A,Z$1,ie$1,X$1,ee$1,I$1,te$1,V,oe$1,b$1,Me,we,Le$1,Ie$1,Ce$1,PHPRequestHandler=class{constructor(e){_(this,b$1),_(this,A),_(this,Z$1),_(this,ie$1),_(this,X$1),_(this,ee$1),_(this,I$1),_(this,te$1),_(this,V),_(this,oe$1);let{documentRoot:t=`/www/`,absoluteUrl:r=typeof location==`object`?location.href:DEFAULT_BASE_URL,rewriteRules:i=[],pathAliases:a=[],getFileNotFoundAction:s=()=>({type:`404`})}=e,C=e=>{e.isDir(t)||e.mkdir(t),e.chdir(t),e.requestHandler=this};if(e.php)C(e.php),this.instanceManager=new SinglePHPInstanceManager({php:e.php});else if(e.phpFactory)this.instanceManager=new PHPProcessManager({phpFactory:async t=>{let r=await e.phpFactory({...t,requestHandler:this});return C(r),r},maxPhpInstances:e.maxPhpInstances});else throw Error(`Either php or phpFactory must be provided in the configuration.`);x(this,V,e.cookieStore===void 0?new HttpCookieStore:e.cookieStore),x(this,A,t);let L=new URL(r);x(this,ie$1,L.hostname),x(this,X$1,L.port?Number(L.port):L.protocol===`https:`?443:80),x(this,Z$1,(L.protocol||``).replace(`:`,``));let $=u(this,X$1)!==443&&u(this,X$1)!==80;x(this,ee$1,[u(this,ie$1),$?`:${u(this,X$1)}`:``].join(``)),x(this,I$1,L.pathname.replace(/\/+$/,``)),x(this,te$1,[`${u(this,Z$1)}://`,u(this,ee$1),u(this,I$1)].join(``)),this.rewriteRules=i,x(this,oe$1,a),this.getFileNotFoundAction=s}async getPrimaryPhp(){return await this.instanceManager.getPrimaryPhp()}pathToInternalUrl(e){return e.startsWith(`/`)||(e=`/${e}`),`${this.absoluteUrl}${e}`}internalUrlToPath(e){let t=new URL(e,`https://playground.internal`);return t.pathname.startsWith(u(this,I$1))&&(t.pathname=t.pathname.slice(u(this,I$1).length)),toRelativeUrl(t)}get absoluteUrl(){return u(this,te$1)}get documentRoot(){return u(this,A)}async request(e){let t=await this.requestStreamed(e),r=await PHPResponse.fromStreamedResponse(t);return r.ok()&&r.exitCode!==0?new PHPResponse(500,r.headers,r.bytes,r.errors,r.exitCode):r}async requestStreamed(e){let t=looksLikeAbsoluteUrl(e.url),r=new URL(e.url.split(`#`)[0],t?void 0:DEFAULT_BASE_URL),i=v$1(this,b$1,Me).call(this,r),a=await this.getPrimaryPhp(),s=removePathPrefix(decodeURIComponent(i.pathname),u(this,I$1)),C=v$1(this,b$1,we).call(this,s);if(C===void 0)return StreamedPHPResponse.forHttpCode(404);if(a.isDir(C)){if(!s.endsWith(`/`))return StreamedPHPResponse.fromPHPResponse(new PHPResponse(301,{location:[`${i.pathname}/`]},/* @__PURE__ */ new Uint8Array));for(let e of[`index.php`,`index.html`]){let t=g$1(C,e);if(a.isFile(t)){C=t,i.pathname=g$1(i.pathname,e);break}}}if(!a.isFile(C)){let e=s;for(;e.startsWith(`/`)&&e!==W$1(e);){e=W$1(e);let t=v$1(this,b$1,we).call(this,e);if(t!==void 0&&a.isFile(t)&&isPHPFilePath(t)){C=t;break}}}if(!a.isFile(C)){let e=this.getFileNotFoundAction(i.pathname);switch(e.type){case`response`:return StreamedPHPResponse.fromPHPResponse(e.response);case`internal-redirect`:{let t=j$2(u(this,A),e.uri);if(t===void 0)return StreamedPHPResponse.forHttpCode(404);C=t;break}case`404`:return StreamedPHPResponse.forHttpCode(404);default:throw Error(`Unsupported file-not-found action type: '${e.type}'`)}}if(a.isFile(C)){if(isPHPFilePath(C))return await v$1(this,b$1,Ie$1).call(this,e,r,i,C);let t=F$2(C).toLowerCase();if(a.listFiles(W$1(C)).some(e=>e.toLowerCase()===t))return StreamedPHPResponse.fromPHPResponse(v$1(this,b$1,Le$1).call(this,a,C))}return StreamedPHPResponse.forHttpCode(404)}prepare_$_SERVER_superglobal(e,t,r){let i={REMOTE_ADDR:`127.0.0.1`,DOCUMENT_ROOT:u(this,A),HTTPS:u(this,te$1).startsWith(`https://`)?`on`:``};return i.REQUEST_URI=e.pathname+e.search,r.startsWith(u(this,A))&&(i.SCRIPT_NAME=r.substring(u(this,A).length),i.PHP_SELF=t.pathname,i.REQUEST_URI.startsWith(i.SCRIPT_NAME)&&(i.PATH_INFO=i.REQUEST_URI.substring(i.SCRIPT_NAME.length),i.PATH_INFO.includes(`?`)&&(i.PATH_INFO=i.PATH_INFO.substring(0,i.PATH_INFO.indexOf(`?`))))),i.QUERY_STRING=t.search.substring(1),i}async[Symbol.asyncDispose](){await this.instanceManager[Symbol.asyncDispose]()}};A=/* @__PURE__ */ new WeakMap,Z$1=/* @__PURE__ */ new WeakMap,ie$1=/* @__PURE__ */ new WeakMap,X$1=/* @__PURE__ */ new WeakMap,ee$1=/* @__PURE__ */ new WeakMap,I$1=/* @__PURE__ */ new WeakMap,te$1=/* @__PURE__ */ new WeakMap,V=/* @__PURE__ */ new WeakMap,oe$1=/* @__PURE__ */ new WeakMap,b$1=/* @__PURE__ */ new WeakSet,Me=function(e){let t=applyRewriteRules(removePathPrefix(decodeURIComponent(e.pathname),u(this,I$1)),this.rewriteRules),r=new URL(g$1(u(this,I$1),t).replace(/^[^?#]*/,e=>e.replaceAll(`%`,`%25`)),e.toString());for(let[t,i]of e.searchParams.entries())r.searchParams.append(t,i);return r},we=function(e){for(let t of u(this,oe$1))if(e===t.urlPrefix||e.startsWith(t.urlPrefix+`/`)){let r=e.slice(t.urlPrefix.length);return j$2(t.fsPath,r)}return j$2(u(this,A),e)},Le$1=function(e,t){let r=e.readFileAsBuffer(t);return new PHPResponse(200,{"content-length":[`${r.byteLength}`],"content-type":[inferMimeType(t)],"accept-ranges":[`bytes`],"cache-control":[`public, max-age=0`]},r)},Ie$1=async function(e,t,r,i){let a;try{a=await this.instanceManager.acquirePHPInstance()}catch(e){return e instanceof MaxPhpInstancesError?StreamedPHPResponse.forHttpCode(502):StreamedPHPResponse.forHttpCode(500)}let s;try{s=await v$1(this,b$1,Ce$1).call(this,a.php,e,t,r,i)}catch(e){throw a.reap(),e}return s.finished.finally(()=>{a?.reap()}),s},Ce$1=async function(e,t,r,i,a){let s=`GET`,C={host:u(this,ee$1),...normalizeHeaders(t.headers||{})};u(this,V)&&(C.cookie=u(this,V).getCookieRequestHeader());let L=t.body;if(typeof L==`object`&&!(L instanceof Uint8Array)){s=`POST`;let{bytes:e,contentType:t}=await encodeAsMultipart(L);L=e,C[`content-type`]=t}let $=await e.runStream({relativeUri:ensurePathPrefix(toRelativeUrl(new URL(i.toString())),u(this,I$1)),protocol:u(this,Z$1),method:t.method||s,$_SERVER:this.prepare_$_SERVER_superglobal(r,i,a),body:L,scriptPath:a,headers:C});if(u(this,V)){let e=await $.headers;u(this,V).rememberCookiesFromResponseHeaders(e)}return $};function inferMimeType(e){let t=e.split(`.`).pop();return mimeTypes[t]||mimeTypes._default}function applyRewriteRules(e,t){for(let r of t)if(new RegExp(r.match).test(e)){e=e.replace(r.match,r.replacement);break}return e}function isPHPFilePath(e){return e.toLowerCase().endsWith(`.php`)}function looksLikeAbsoluteUrl(e){try{return new URL(e),!0}catch{return!1}}function rotatePHPRuntime({php:e,recreateRuntime:t,maxRequests:r=400}){return e.enableRuntimeRotation({recreateRuntime:t,maxRequests:r})}async function writeFiles(e,t,r,{rmRoot:i=!1}={}){let a=resolveFileTree(t,r);i&&await e.isDir(t)&&await e.rmdir(t,{recursive:!0});for(let[t,r]of a)await e.fileExists(W$1(t))||await e.mkdir(W$1(t)),await e.writeFile(t,r)}function resolveFileTree(e,t){return Object.entries(t).flatMap(([t,r])=>{let i=I$2(t,e);if(!i)throw Error(`Invalid file tree path ${JSON.stringify(t)}: it must resolve inside ${JSON.stringify(e)}.`);return r instanceof Uint8Array||typeof r==`string`?[[i,r]]:resolveFileTree(i,r)})}const schema12={properties:{name:{type:`string`},version:{type:`string`},mode:{type:`string`,const:`php-extension`},loadWithIniDirective:{$ref:`#/definitions/PHPExtensionLoadDirective`,description:"The first directive of the generated startup `.ini` file. Defaults to `extension`; use `zend_extension` for Zend extensions like Xdebug. Use `false` to stage the `.so` without registering it in php.ini."},iniEntries:{type:`object`,additionalProperties:{type:`string`},description:"Additional `key=value` lines for the generated startup `.ini` file."},env:{type:`object`,additionalProperties:{type:`string`},description:`Environment variables added before the extension is loaded.`},extensionDir:{type:`string`,description:"VFS directory where PHP.wasm writes the extension `.so` file and its per-extension ini file. Defaults to `PHP_EXTENSIONS_DIR`."},artifacts:{type:`array`,items:{type:`object`,properties:{phpVersion:{type:`string`,description:"PHP major/minor version, e.g. `8.4`."},sourcePath:{type:`string`,description:`Relative to the manifest URL/base URL, or an absolute URL.`},extraFiles:{$ref:`#/definitions/PHPExtensionManifestExtraFiles`,description:`URL-backed files needed only by this artifact.`}},required:[`phpVersion`,`sourcePath`],additionalProperties:!1}},extraFiles:{$ref:`#/definitions/PHPExtensionManifestExtraFiles`,description:`URL-backed files shared by every artifact in this manifest.`}}},schema15={properties:{nodes:{items:{properties:{type:{enum:[`file`,`directory`]}}}}}},func2=Object.prototype.hasOwnProperty,schema14={enum:[`extension`,`zend_extension`]};function validate12(e,{instancePath:t=``,parentData:r,parentDataProperty:i,rootData:a=e}={}){let s=null,C=0,L=C,$=!1,ue=C;if(typeof e!=`string`){let e={instancePath:t,schemaPath:`#/definitions/PHPExtensionIniDirective/type`,keyword:`type`,params:{type:`string`},message:`must be string`};s===null?s=[e]:s.push(e),C++}if(e!==`extension`&&e!==`zend_extension`){let e={instancePath:t,schemaPath:`#/definitions/PHPExtensionIniDirective/enum`,keyword:`enum`,params:{allowedValues:schema14.enum},message:`must be equal to one of the allowed values`};s===null?s=[e]:s.push(e),C++}var de=ue===C;if($||=de,!$){let r=C;if(typeof e!=`boolean`){let e={instancePath:t,schemaPath:`#/anyOf/1/type`,keyword:`type`,params:{type:`boolean`},message:`must be boolean`};s===null?s=[e]:s.push(e),C++}if(e!==!1){let e={instancePath:t,schemaPath:`#/anyOf/1/const`,keyword:`const`,params:{allowedValue:!1},message:`must be equal to constant`};s===null?s=[e]:s.push(e),C++}var de=r===C;$||=de}if($)C=L,s!==null&&(L?s.length=L:s=null);else{let e={instancePath:t,schemaPath:`#/anyOf`,keyword:`anyOf`,params:{},message:`must match a schema in anyOf`};return s===null?s=[e]:s.push(e),C++,validate12.errors=s,!1}return validate12.errors=s,C===0}function validate11(e,{instancePath:t=``,parentData:r,parentDataProperty:i,rootData:a=e}={}){let s=null,C=0;if(C===0){if(e&&typeof e==`object`&&!Array.isArray(e)){let r;if(e.name===void 0&&(r=`name`)||e.artifacts===void 0&&(r=`artifacts`))return validate11.errors=[{instancePath:t,schemaPath:`#/required`,keyword:`required`,params:{missingProperty:r},message:`must have required property '`+r+`'`}],!1;{let r=C;for(let r in e)if(!func2.call(schema12.properties,r))return validate11.errors=[{instancePath:t,schemaPath:`#/additionalProperties`,keyword:`additionalProperties`,params:{additionalProperty:r},message:`must NOT have additional properties`}],!1;if(r===C){if(e.name!==void 0){let r=C;if(typeof e.name!=`string`)return validate11.errors=[{instancePath:t+`/name`,schemaPath:`#/properties/name/type`,keyword:`type`,params:{type:`string`},message:`must be string`}],!1;var L=r===C}else var L=!0;if(L){if(e.version!==void 0){let r=C;if(typeof e.version!=`string`)return validate11.errors=[{instancePath:t+`/version`,schemaPath:`#/properties/version/type`,keyword:`type`,params:{type:`string`},message:`must be string`}],!1;var L=r===C}else var L=!0;if(L){if(e.mode!==void 0){let r=e.mode,i=C;if(typeof r!=`string`)return validate11.errors=[{instancePath:t+`/mode`,schemaPath:`#/properties/mode/type`,keyword:`type`,params:{type:`string`},message:`must be string`}],!1;if(r!==`php-extension`)return validate11.errors=[{instancePath:t+`/mode`,schemaPath:`#/properties/mode/const`,keyword:`const`,params:{allowedValue:`php-extension`},message:`must be equal to constant`}],!1;var L=i===C}else var L=!0;if(L){if(e.loadWithIniDirective!==void 0){let r=C;validate12(e.loadWithIniDirective,{instancePath:t+`/loadWithIniDirective`,parentData:e,parentDataProperty:`loadWithIniDirective`,rootData:a})||(s=s===null?validate12.errors:s.concat(validate12.errors),C=s.length);var L=r===C}else var L=!0;if(L){if(e.iniEntries!==void 0){let r=e.iniEntries,i=C;if(C===i){if(r&&typeof r==`object`&&!Array.isArray(r))for(let e in r){let i=C;if(typeof r[e]!=`string`)return validate11.errors=[{instancePath:t+`/iniEntries/`+e.replace(/~/g,`~0`).replace(/\//g,`~1`),schemaPath:`#/properties/iniEntries/additionalProperties/type`,keyword:`type`,params:{type:`string`},message:`must be string`}],!1;if(i!==C)break}else return validate11.errors=[{instancePath:t+`/iniEntries`,schemaPath:`#/properties/iniEntries/type`,keyword:`type`,params:{type:`object`},message:`must be object`}],!1}var L=i===C}else var L=!0;if(L){if(e.env!==void 0){let r=e.env,i=C;if(C===i){if(r&&typeof r==`object`&&!Array.isArray(r))for(let e in r){let i=C;if(typeof r[e]!=`string`)return validate11.errors=[{instancePath:t+`/env/`+e.replace(/~/g,`~0`).replace(/\//g,`~1`),schemaPath:`#/properties/env/additionalProperties/type`,keyword:`type`,params:{type:`string`},message:`must be string`}],!1;if(i!==C)break}else return validate11.errors=[{instancePath:t+`/env`,schemaPath:`#/properties/env/type`,keyword:`type`,params:{type:`object`},message:`must be object`}],!1}var L=i===C}else var L=!0;if(L){if(e.extensionDir!==void 0){let r=C;if(typeof e.extensionDir!=`string`)return validate11.errors=[{instancePath:t+`/extensionDir`,schemaPath:`#/properties/extensionDir/type`,keyword:`type`,params:{type:`string`},message:`must be string`}],!1;var L=r===C}else var L=!0;if(L){if(e.artifacts!==void 0){let r=e.artifacts,i=C;if(C===i){if(Array.isArray(r)){var $=!0;let e=r.length;for(let i=0;i<e;i++){let e=r[i],a=C;if(C===a){if(e&&typeof e==`object`&&!Array.isArray(e)){let r;if(e.phpVersion===void 0&&(r=`phpVersion`)||e.sourcePath===void 0&&(r=`sourcePath`))return validate11.errors=[{instancePath:t+`/artifacts/`+i,schemaPath:`#/properties/artifacts/items/required`,keyword:`required`,params:{missingProperty:r},message:`must have required property '`+r+`'`}],!1;{let r=C;for(let r in e)if(r!==`phpVersion`&&r!==`sourcePath`&&r!==`extraFiles`)return validate11.errors=[{instancePath:t+`/artifacts/`+i,schemaPath:`#/properties/artifacts/items/additionalProperties`,keyword:`additionalProperties`,params:{additionalProperty:r},message:`must NOT have additional properties`}],!1;if(r===C){if(e.phpVersion!==void 0){let r=C;if(typeof e.phpVersion!=`string`)return validate11.errors=[{instancePath:t+`/artifacts/`+i+`/phpVersion`,schemaPath:`#/properties/artifacts/items/properties/phpVersion/type`,keyword:`type`,params:{type:`string`},message:`must be string`}],!1;var ue=r===C}else var ue=!0;if(ue){if(e.sourcePath!==void 0){let r=C;if(typeof e.sourcePath!=`string`)return validate11.errors=[{instancePath:t+`/artifacts/`+i+`/sourcePath`,schemaPath:`#/properties/artifacts/items/properties/sourcePath/type`,keyword:`type`,params:{type:`string`},message:`must be string`}],!1;var ue=r===C}else var ue=!0;if(ue){if(e.extraFiles!==void 0){let r=e.extraFiles,a=C;if(C===C){if(r&&typeof r==`object`&&!Array.isArray(r)){let e=C;for(let e in r)if(e!==`vfsRoot`&&e!==`nodes`)return validate11.errors=[{instancePath:t+`/artifacts/`+i+`/extraFiles`,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/additionalProperties`,keyword:`additionalProperties`,params:{additionalProperty:e},message:`must NOT have additional properties`}],!1;if(e===C){if(r.vfsRoot!==void 0){let e=C;if(typeof r.vfsRoot!=`string`)return validate11.errors=[{instancePath:t+`/artifacts/`+i+`/extraFiles/vfsRoot`,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/properties/vfsRoot/type`,keyword:`type`,params:{type:`string`},message:`must be string`}],!1;var de=e===C}else var de=!0;if(de){if(r.nodes!==void 0){let e=r.nodes,a=C;if(C===a){if(Array.isArray(e)){var fe=!0;let r=e.length;for(let a=0;a<r;a++){let r=e[a],s=C;if(C===s){if(r&&typeof r==`object`&&!Array.isArray(r)){let e;if(r.vfsPath===void 0&&(e=`vfsPath`))return validate11.errors=[{instancePath:t+`/artifacts/`+i+`/extraFiles/nodes/`+a,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/required`,keyword:`required`,params:{missingProperty:e},message:`must have required property '`+e+`'`}],!1;{let e=C;for(let e in r)if(e!==`vfsPath`&&e!==`type`&&e!==`sourcePath`)return validate11.errors=[{instancePath:t+`/artifacts/`+i+`/extraFiles/nodes/`+a,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/additionalProperties`,keyword:`additionalProperties`,params:{additionalProperty:e},message:`must NOT have additional properties`}],!1;if(e===C){if(r.vfsPath!==void 0){let e=C;if(typeof r.vfsPath!=`string`)return validate11.errors=[{instancePath:t+`/artifacts/`+i+`/extraFiles/nodes/`+a+`/vfsPath`,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/properties/vfsPath/type`,keyword:`type`,params:{type:`string`},message:`must be string`}],!1;var pe=e===C}else var pe=!0;if(pe){if(r.type!==void 0){let e=r.type,s=C;if(typeof e!=`string`)return validate11.errors=[{instancePath:t+`/artifacts/`+i+`/extraFiles/nodes/`+a+`/type`,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/properties/type/type`,keyword:`type`,params:{type:`string`},message:`must be string`}],!1;if(e!==`file`&&e!==`directory`)return validate11.errors=[{instancePath:t+`/artifacts/`+i+`/extraFiles/nodes/`+a+`/type`,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/properties/type/enum`,keyword:`enum`,params:{allowedValues:schema15.properties.nodes.items.properties.type.enum},message:`must be equal to one of the allowed values`}],!1;var pe=s===C}else var pe=!0;if(pe){if(r.sourcePath!==void 0){let e=C;if(typeof r.sourcePath!=`string`)return validate11.errors=[{instancePath:t+`/artifacts/`+i+`/extraFiles/nodes/`+a+`/sourcePath`,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/properties/sourcePath/type`,keyword:`type`,params:{type:`string`},message:`must be string`}],!1;var pe=e===C}else var pe=!0}}}}}else return validate11.errors=[{instancePath:t+`/artifacts/`+i+`/extraFiles/nodes/`+a,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/type`,keyword:`type`,params:{type:`object`},message:`must be object`}],!1}if(s!==C)break}}else return validate11.errors=[{instancePath:t+`/artifacts/`+i+`/extraFiles/nodes`,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/type`,keyword:`type`,params:{type:`array`},message:`must be array`}],!1}var de=a===C}else var de=!0}}}else return validate11.errors=[{instancePath:t+`/artifacts/`+i+`/extraFiles`,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/type`,keyword:`type`,params:{type:`object`},message:`must be object`}],!1}var ue=a===C}else var ue=!0}}}}}else return validate11.errors=[{instancePath:t+`/artifacts/`+i,schemaPath:`#/properties/artifacts/items/type`,keyword:`type`,params:{type:`object`},message:`must be object`}],!1}if(a!==C)break}}else return validate11.errors=[{instancePath:t+`/artifacts`,schemaPath:`#/properties/artifacts/type`,keyword:`type`,params:{type:`array`},message:`must be array`}],!1}var L=i===C}else var L=!0;if(L){if(e.extraFiles!==void 0){let r=e.extraFiles,i=C;if(C===C){if(r&&typeof r==`object`&&!Array.isArray(r)){let e=C;for(let e in r)if(e!==`vfsRoot`&&e!==`nodes`)return validate11.errors=[{instancePath:t+`/extraFiles`,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/additionalProperties`,keyword:`additionalProperties`,params:{additionalProperty:e},message:`must NOT have additional properties`}],!1;if(e===C){if(r.vfsRoot!==void 0){let e=C;if(typeof r.vfsRoot!=`string`)return validate11.errors=[{instancePath:t+`/extraFiles/vfsRoot`,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/properties/vfsRoot/type`,keyword:`type`,params:{type:`string`},message:`must be string`}],!1;var Oe=e===C}else var Oe=!0;if(Oe){if(r.nodes!==void 0){let e=r.nodes,i=C;if(C===i){if(Array.isArray(e)){var Ae=!0;let r=e.length;for(let i=0;i<r;i++){let r=e[i],a=C;if(C===a){if(r&&typeof r==`object`&&!Array.isArray(r)){let e;if(r.vfsPath===void 0&&(e=`vfsPath`))return validate11.errors=[{instancePath:t+`/extraFiles/nodes/`+i,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/required`,keyword:`required`,params:{missingProperty:e},message:`must have required property '`+e+`'`}],!1;{let e=C;for(let e in r)if(e!==`vfsPath`&&e!==`type`&&e!==`sourcePath`)return validate11.errors=[{instancePath:t+`/extraFiles/nodes/`+i,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/additionalProperties`,keyword:`additionalProperties`,params:{additionalProperty:e},message:`must NOT have additional properties`}],!1;if(e===C){if(r.vfsPath!==void 0){let e=C;if(typeof r.vfsPath!=`string`)return validate11.errors=[{instancePath:t+`/extraFiles/nodes/`+i+`/vfsPath`,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/properties/vfsPath/type`,keyword:`type`,params:{type:`string`},message:`must be string`}],!1;var je=e===C}else var je=!0;if(je){if(r.type!==void 0){let e=r.type,a=C;if(typeof e!=`string`)return validate11.errors=[{instancePath:t+`/extraFiles/nodes/`+i+`/type`,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/properties/type/type`,keyword:`type`,params:{type:`string`},message:`must be string`}],!1;if(e!==`file`&&e!==`directory`)return validate11.errors=[{instancePath:t+`/extraFiles/nodes/`+i+`/type`,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/properties/type/enum`,keyword:`enum`,params:{allowedValues:schema15.properties.nodes.items.properties.type.enum},message:`must be equal to one of the allowed values`}],!1;var je=a===C}else var je=!0;if(je){if(r.sourcePath!==void 0){let e=C;if(typeof r.sourcePath!=`string`)return validate11.errors=[{instancePath:t+`/extraFiles/nodes/`+i+`/sourcePath`,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/properties/sourcePath/type`,keyword:`type`,params:{type:`string`},message:`must be string`}],!1;var je=e===C}else var je=!0}}}}}else return validate11.errors=[{instancePath:t+`/extraFiles/nodes/`+i,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/type`,keyword:`type`,params:{type:`object`},message:`must be object`}],!1}if(a!==C)break}}else return validate11.errors=[{instancePath:t+`/extraFiles/nodes`,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/type`,keyword:`type`,params:{type:`array`},message:`must be array`}],!1}var Oe=i===C}else var Oe=!0}}}else return validate11.errors=[{instancePath:t+`/extraFiles`,schemaPath:`#/definitions/PHPExtensionManifestExtraFiles/type`,keyword:`type`,params:{type:`object`},message:`must be object`}],!1}var L=i===C}else var L=!0}}}}}}}}}}}else return validate11.errors=[{instancePath:t,schemaPath:`#/type`,keyword:`type`,params:{type:`object`},message:`must be object`}],!1}return validate11.errors=s,C===0}function validate10(e,{instancePath:t=``,parentData:r,parentDataProperty:i,rootData:a=e}={}){let s=null,C=0;return validate11(e,{instancePath:t,parentData:r,parentDataProperty:i,rootData:a})||(s=s===null?validate11.errors:s.concat(validate11.errors),C=s.length),validate10.errors=s,C===0}const PHP_EXTENSIONS_DIR=`/internal/shared/extensions`,MAX_EXTENSION_SIDECAR_FILE_REQUESTS=5;async function resolvePHPExtension(e){let t=e.fetch??globalThis.fetch,r=e.source,i=e.name,a,s={},C=[],L,$,ue,de;if(r.format===`so`){if(i||=r.name,!i)throw Error(`name is required when loading an extension from direct bytes.`);a=toUint8Array(r.bytes)}else if(r.format===`url`){let e;try{e=new URL(String(r.url))}catch{throw Error(`source.url must be an absolute URL when loading a PHP extension from a direct URL. Received: ${String(r.url)}`)}if(i||=r.name,!i&&e.pathname.endsWith(`.so`)&&(i=F$2(e.pathname).slice(0,-3)),!i)throw Error(`name is required when loading an extension from a direct URL.`);a=await fetchBytes(t,e)}else{let fe,pe;if(`manifest`in r?(fe=r.manifest,r.baseUrl&&(pe=new URL(String(r.baseUrl)))):(pe=new URL(String(r.manifestUrl)),fe=await(await t(pe)).json()),!validate10(fe))throw Error(`Invalid PHP extension manifest: ${JSON.stringify(validate10.errors)}`);let Oe=fe;if(!pe)throw Error(`Manifest artifacts require a manifest URL or baseUrl so relative files can be resolved.`);let Ae=Oe.artifacts.find(t=>t.phpVersion===e.phpVersion);if(!Ae)throw Error(`No extension artifact found for PHP ${e.phpVersion}.`);i??=Oe.name,L=Oe.loadWithIniDirective,$=Oe.iniEntries,ue=Oe.env,de=Oe.extensionDir;let je=new v$2({concurrency:MAX_EXTENSION_SIDECAR_FILE_REQUESTS}),Ne=[];for(let e of[Oe.extraFiles,Ae.extraFiles])for(let r of e?.nodes??[]){let i=g$1(e.vfsRoot??``,r.vfsPath);if(r.type===`directory`){C.push(i);continue}if(!r.sourcePath)continue;let a=new URL(r.sourcePath,pe);Ne.push(je.run(()=>fetchBytes(t,a)).then(e=>{s[i]=e}))}let[ze]=await Promise.all([fetchBytes(t,new URL(Ae.sourcePath,pe)),...Ne]);a=ze}let fe=c$1(e.extensionDir??de??`/internal/shared/extensions`);e.extraFiles&&(Object.assign(s,e.extraFiles.files),C.push(...e.extraFiles.directories??[]));let pe=e.loadWithIniDirective??L??`extension`,Oe={...$,...e.iniEntries},Ae=g$1(fe,`${i}.so`),je=createPHPExtensionIniFile({directive:pe,extensionDir:fe,name:i,soPath:Ae,iniEntries:Oe}),Ne={...ue,...e.env};return{soPath:Ae,soBytes:a,...je,extraFiles:{files:s,directories:C},env:Object.keys(Ne).length?Ne:void 0,extensionDir:fe}}function withResolvedPHPExtensions(e,t){var r;if(!t.length)return e;let i={...e.ENV};for(let e of t){if(Object.assign(i,e.env),!e.iniPath)continue;let t=i.PHP_INI_SCAN_DIR?.split(`:`)??[];t.includes(e.extensionDir)||(t.push(e.extensionDir),i.PHP_INI_SCAN_DIR=t.join(`:`))}let a=e.preRun??[];return{...e,ENV:i,preRun:[...a,e=>{for(let r of t)installPHPExtensionFilesSync(e.FS,r)}]}}function installPHPExtensionFilesSync(e,t){let r;if(`soPath`in t)r=t;else{let e=t.extensionDir??`/internal/shared/extensions`,i=t.loadWithIniDirective??`extension`,a=g$1(e,`${t.name}.so`),s=createPHPExtensionIniFile({directive:i,extensionDir:e,name:t.name,soPath:a,iniEntries:t.iniEntries});r={soPath:a,soBytes:toUint8Array(t.soBytes),...s,extraFiles:t.extraFiles,env:t.env,extensionDir:e}}if(mkdirIfMissing(e,r.extensionDir),e.writeFile(r.soPath,r.soBytes),r.iniPath&&r.iniContent!==void 0&&e.writeFile(r.iniPath,r.iniContent),r.extraFiles){let{directories:t=[],files:i}=r.extraFiles;for(let r of t)mkdirIfMissing(e,r);for(let[t,r]of Object.entries(i))mkdirIfMissing(e,W$1(t)),e.writeFile(t,r)}return r}function createPHPExtensionIniFile(e){if(e.directive===!1)return{};let t=[`${e.directive}=${e.soPath}`,...Object.entries(e.iniEntries??{}).map(([e,t])=>`${e}=${t}`)];return{iniPath:g$1(e.extensionDir,`${e.name}.ini`),iniContent:t.join(`
`)}}function mkdirIfMissing(e,t){FSHelpers.fileExists(e,t)||e.mkdirTree(t)}async function fetchBytes(e,t){let r=await e(t);if(!r.ok)throw Error(`Failed to fetch ${String(t)}: ${r.status}`);return new Uint8Array(await r.arrayBuffer())}function toUint8Array(e){return e instanceof Uint8Array?e:new Uint8Array(e)}function isLegacyPhpInstance(e){var t;let r=e[Object.getOwnPropertySymbols(e)[0]]?.phpVersion?.major;return typeof r==`number`&&r<7}function ensureProxyFSHasMmapSupport(e){let t=e[Object.getOwnPropertySymbols(e)[0]],r=t.PROXYFS,i=t.FS;r.stream_ops.mmap||(r.stream_ops.mmap=function(e,r,a,s,C){if(!i.isFile(e.node.mode))throw new i.ErrnoError(19);if(a!==0)throw new i.ErrnoError(22);let L=t.malloc(r);if(!L)throw new i.ErrnoError(48);let $=t.HEAPU8.subarray(L,L+r),ue=0;for(;ue<r;){let t=e.stream_ops.read(e,$,ue,r-ue,ue);if(t<=0)break;ue+=t}if(ue!==r)throw t.free(L),new i.ErrnoError(5);return{ptr:L,allocated:!0}},r.stream_ops.msync=function(e,t,r,i,a){return a&2||e.stream_ops.write(e,t,r,i,r,!1),0})}async function proxyFileSystem(e,t,r){let i=isLegacyPhpInstance(t),a=Object.getOwnPropertySymbols(e)[0];for(let s of r)e.fileExists(s)||e.mkdir(s),t.mkdir(s),await t.mount(s,t=>{i||ensureProxyFSHasMmapSupport(t);let r=Object.getOwnPropertySymbols(t)[0];return t[r].FS.mount(t[r].PROXYFS,{root:s,fs:e[a].FS},s),()=>{try{t[r].FS.unmount(s)}catch{}}});t.addEventListener(`request.end`,()=>{e.dispatchEvent({type:`proxyfs.request.end`})})}function isPathToSharedFS(e,t){var r;return e[Object.getOwnPropertySymbols(e)[0]].FS.lookupPath(t,{noent_okay:!0})?.node?.isSharedFS??!1}function sandboxedSpawnHandlerFactory(e){return S$3(async function(t,r,i){r.notifySpawn(),t?.[0]===`/bin/sh`&&t?.[1]===`-c`&&typeof t[2]==`string`&&(t=x$1(t[2])),t[0]===`exec`&&t.shift(),(t[0].endsWith(`.php`)||t[0].endsWith(`.phar`))&&t.unshift(`php`);let a=t[0].split(`/`).pop();if(t[0]===`/usr/bin/env`&&t[1]===`stty`&&t[2]===`size`)r.stdout(`18 140`),r.exit(0);else if(a===`tput`&&t[1]===`cols`)r.stdout(`140`),r.exit(0);else if(a===`less`){r.on(`stdin`,e=>{r.stdout(e)}),await new Promise(e=>{r.childProcess.stdin.on(`finish`,()=>{e(!0)})}),r.exit(0);return}if(![`php`,`ls`,`pwd`].includes(a??``)){r.exit(127);return}if(!e){T$1.warn(`Tried to spawn a PHP subprocess, but the sandboxed spawn handler was created without a getPHPInstance function.`),r.exit(127);return}let{php:s,reap:C}=await e();try{i.cwd&&await s.chdir(i.cwd);let e=await s.cwd();switch(a){case`php`:{let e=await s.cli(t,{env:{...i.env,SCRIPT_PATH:t[1],SHELL_PIPE:`0`}});e.stdout.pipeTo(new WritableStream({write(e){r.stdout(e)}})),e.stderr.pipeTo(new WritableStream({write(e){r.stderr(e)}})),r.exit(await e.exitCode);break}case`ls`:{let i=await s.listFiles(t[1]??e);for(let e of i)r.stdout(e+`
`);await new Promise(e=>setTimeout(e,10)),r.exit(0);break}case`pwd`:r.stdout(e+`
`),await new Promise(e=>setTimeout(e,10)),r.exit(0)}}catch(e){let t=e instanceof Error?e.message+`
`+e.stack:typeof e==`object`&&e?JSON.stringify(e,Object.getOwnPropertyNames(e)):String(e);throw r.stderr(`[spawn error] ${t}`),r.exit(1),e}finally{C()}})}function exposeSync(e,t,r,i=[`*`]){return expose(e,t,i,r.afterResponseSent)}function createSyncProxy(e,t=[],r){return new Proxy(()=>{},{get(i,a){return a===`then`&&!t.length?{then:(t,i)=>i(createSyncProxy(e,[],r))}:createSyncProxy(e,[...t,a],r)},set(i,a,s){let[C,L]=toWireValue(s);return r.send(e,{type:MessageType.SET,path:[...t,a].map(String),value:C},L),!0},apply(i,a,s){if(t.at(-1)===`bind`)return createSyncProxy(e,t.slice(0,-1),r);let[C,L]=processArguments(s);return fromWireValue(r.send(e,{type:MessageType.APPLY,path:t.map(String),argumentList:C},L))},construct(i,a){let[s,C]=processArguments(a);return fromWireValue(r.send(e,{type:MessageType.CONSTRUCT,path:t.map(String),argumentList:s},C))}})}function wrapSync(e,t){return createSyncProxy(e,[],t)}var NodeSABSyncReceiveMessageTransport=class e{static async create(){if(!e.receiveMessageOnPort)try{e.receiveMessageOnPort=require___vite_browser_external().receiveMessageOnPort}catch{e.receiveMessageOnPort=await Promise.resolve().then(()=>/* @__PURE__ */ __toESM(require___vite_browser_external(),1)).then(e=>e.receiveMessageOnPort)}return new e}constructor(){}afterResponseSent(e){let{notifyBuffer:t}=e.data;if(t){let e=new Int32Array(t);e[0]=1,Atomics.notify(e,0)}}send(t,r,i){var a;let s=new SharedArrayBuffer(4),C=new Int32Array(s);C[0]=0;let L=generateUUID();if(t.postMessage({...r,id:L,notifyBuffer:s},i),Atomics.wait(C,0,0,5e3)===`timed-out`)throw Error(`Timeout waiting for response`);for(;;){let r=e.receiveMessageOnPort(t);if(r.message?.id===L)return r.message;if(!r)throw Error(`No response received`)}}};
/**
* Original, unmodified Comlink library from Google:
*
* @license
* Copyright 2019 Google LLC
* SPDX-License-Identifier: Apache-2.0
*/
const proxyMarker=Symbol(`Comlink.proxy`),createEndpoint=Symbol(`Comlink.endpoint`),releaseProxy=Symbol(`Comlink.releaseProxy`),finalizer=Symbol(`Comlink.finalizer`),throwMarker=Symbol(`Comlink.thrown`),WireValueType={RAW:`RAW`,HANDLER:`HANDLER`},MessageType={GET:`GET`,SET:`SET`,APPLY:`APPLY`,CONSTRUCT:`CONSTRUCT`,ENDPOINT:`ENDPOINT`,RELEASE:`RELEASE`},isObject=e=>typeof e==`object`&&!!e||typeof e==`function`,proxyTransferHandler={canHandle:e=>isObject(e)&&e[proxyMarker],serialize(e){
/**
* @license
* Copyright 2019 Google LLC
* SPDX-License-Identifier: Apache-2.0
*/
let{port1:t,port2:r}=new MessageChannel;return expose(e,t),[r,[r]]},deserialize(e){return e.start(),wrap(e)}},throwTransferHandler$1={canHandle:e=>isObject(e)&&throwMarker in e,serialize({value:e}){let t;return t=e instanceof Error?{isError:!0,value:{message:e.message,name:e.name,stack:e.stack}}:{isError:!1,value:e},[t,[]]},deserialize(e){throw e.isError?Object.assign(Error(e.value.message),e.value):e.value}},transferHandlers=/* @__PURE__ */ new Map([[`proxy`,proxyTransferHandler],[`throw`,throwTransferHandler$1]]);function isAllowedOrigin(e,t){for(let r of e)if(t===r||r===`*`||r instanceof RegExp&&r.test(t))return!0;return!1}function expose(e,t=globalThis,r=[`*`],i){t.addEventListener(`message`,function a(s){if(!s||!s.data)return;if(!isAllowedOrigin(r,s.origin)){console.warn(`Invalid origin '${s.origin}' for comlink proxy`);return}let{id:C,type:L,path:$}={path:[],...s.data},ue=(s.data.argumentList||[]).map(fromWireValue),de;try{let t=$.slice(0,-1).reduce((e,t)=>e[t],e),r=$.reduce((e,t)=>e[t],e);switch(L){case MessageType.GET:de=r;break;case MessageType.SET:t[$.slice(-1)[0]]=fromWireValue(s.data.value),de=!0;break;case MessageType.APPLY:de=r.apply(t,ue);break;case MessageType.CONSTRUCT:de=proxy(new r(...ue));break;case MessageType.ENDPOINT:{let{port1:t,port2:r}=new MessageChannel;expose(e,r),de=transfer(t,[t])}break;case MessageType.RELEASE:de=void 0;break;default:return}}catch(e){de={value:e,[throwMarker]:0}}Promise.resolve(de).catch(e=>({value:e,[throwMarker]:0})).then(r=>{let[i,s]=toWireValue(r);t.postMessage({...i,id:C},s),L===MessageType.RELEASE&&(t.removeEventListener(`message`,a),closeEndPoint(t),finalizer in e&&typeof e[finalizer]==`function`&&e[finalizer]())}).catch(()=>{let[e,r]=toWireValue({value:/* @__PURE__ */ TypeError(`Unserializable return value`),[throwMarker]:0});t.postMessage({...e,id:C},r)}).finally(()=>{i?.(s)})}),t.start&&t.start()}function isMessagePort(e){return e.constructor.name===`MessagePort`}function closeEndPoint(e){isMessagePort(e)&&e.close()}function wrap(e,t){let r=/* @__PURE__ */ new Map;return e.addEventListener(`message`,function(e){let{data:t}=e;if(!t||!t.id)return;let i=r.get(t.id);if(i)try{i(t)}finally{r.delete(t.id)}}),createProxy(e,r,[],t)}function throwIfProxyReleased(e){if(e)throw Error(`Proxy has been released and is not useable`)}function releaseEndpoint(e){return requestResponseMessage(e,/* @__PURE__ */ new Map,{type:MessageType.RELEASE}).then(()=>{closeEndPoint(e)})}const proxyCounter=/* @__PURE__ */ new WeakMap,proxyFinalizers=`FinalizationRegistry`in globalThis&&new FinalizationRegistry(e=>{let t=(proxyCounter.get(e)||0)-1;proxyCounter.set(e,t),t===0&&releaseEndpoint(e)});function registerProxy(e,t){let r=(proxyCounter.get(t)||0)+1;proxyCounter.set(t,r),proxyFinalizers&&proxyFinalizers.register(e,t,e)}function unregisterProxy(e){proxyFinalizers&&proxyFinalizers.unregister(e)}function createProxy(e,t,r=[],i=function(){}){let a=!1,s=new Proxy(i,{get(i,C){if(throwIfProxyReleased(a),C===releaseProxy)return()=>{unregisterProxy(s),releaseEndpoint(e),t.clear(),a=!0};if(C===`then`){if(r.length===0)return{then:()=>s};let i=requestResponseMessage(e,t,{type:MessageType.GET,path:r.map(e=>e.toString())}).then(fromWireValue);return i.then.bind(i)}return createProxy(e,t,[...r,C])},set(i,s,C){throwIfProxyReleased(a);let[L,$]=toWireValue(C);return requestResponseMessage(e,t,{type:MessageType.SET,path:[...r,s].map(e=>e.toString()),value:L},$).then(fromWireValue)},apply(i,s,C){throwIfProxyReleased(a);let L=r[r.length-1];if(L===createEndpoint)return requestResponseMessage(e,t,{type:MessageType.ENDPOINT}).then(fromWireValue);if(L===`bind`)return createProxy(e,t,r.slice(0,-1));let[$,ue]=processArguments(C);return requestResponseMessage(e,t,{type:MessageType.APPLY,path:r.map(e=>e.toString()),argumentList:$},ue).then(fromWireValue)},construct(i,s){throwIfProxyReleased(a);let[C,L]=processArguments(s);return requestResponseMessage(e,t,{type:MessageType.CONSTRUCT,path:r.map(e=>e.toString()),argumentList:C},L).then(fromWireValue)}});return registerProxy(s,e),s}function myFlat(e){return Array.prototype.concat.apply([],e)}function processArguments(e){let t=e.map(toWireValue);return[t.map(e=>e[0]),myFlat(t.map(e=>e[1]))]}const transferCache=/* @__PURE__ */ new WeakMap;function transfer(e,t){return transferCache.set(e,t),e}function proxy(e){return Object.assign(e,{[proxyMarker]:!0})}function windowEndpoint(e,t=globalThis,r=`*`){let i=/* @__PURE__ */ new WeakMap;return{postMessage:(t,i)=>e.postMessage(t,r,i),addEventListener:(r,a,s)=>{let C=i.get(a);C||(C=r=>{r.source===e&&(typeof a==`function`?a.call(t,r):a.handleEvent(r))},i.set(a,C)),t.addEventListener(r,C,s)},removeEventListener:(e,r,a)=>{let s=i.get(r);s&&t.removeEventListener(e,s,a)}}}function toWireValue(e){for(let[t,r]of transferHandlers)if(r.canHandle(e)){let[i,a]=r.serialize(e);return[{type:WireValueType.HANDLER,name:t,value:i},a]}return[{type:WireValueType.RAW,value:e},transferCache.get(e)||[]]}function fromWireValue(e){switch(e.type){case WireValueType.HANDLER:return transferHandlers.get(e.name).deserialize(e.value);case WireValueType.RAW:return e.value}}function requestResponseMessage(e,t,r,i){return new Promise(a=>{let s=generateUUID();t.set(s,a),e.start&&e.start(),e.postMessage({id:s,...r},i)})}function generateUUID(){return[,,,,].fill(0).map(()=>Math.floor(Math.random()*(2**53-1)).toString(16)).join(`-`)}function nodeEndpoint(e){let t=/* @__PURE__ */ new WeakMap;return{postMessage:e.postMessage.bind(e),addEventListener:(r,i)=>{let a=e=>{`handleEvent`in i?i.handleEvent({data:e}):i({data:e})};e.on(`message`,a),t.set(i,a)},removeEventListener:(r,i)=>{let a=t.get(i);a&&(e.off(`message`,a),t.delete(i))},start:e.start&&e.start.bind(e)}}const proxyByListener=/* @__PURE__ */ new WeakMap;function nodeProcessEndpoint(e){let t=e||process;if(typeof t.send!=`function`)throw Error(`IPC channel is not available. Did you forget to fork the process?`);let r=t;return{postMessage(e,t){var i;if(t&&t.length>0)throw Error(`Transferable objects are not supported for nodeProcessEndpoint`);(i=r.send)==null||i.call(r,e)},addEventListener(e,t){let i=typeof t==`function`?e=>t({data:e}):e=>t.handleEvent({data:e});proxyByListener.set(t,i),r.addListener(e,i)},removeEventListener(e,t){let i=proxyByListener.get(t);i&&(proxyByListener.delete(t),r.removeListener(e,i))},start(){}}}const list=[Error,EvalError,RangeError,ReferenceError,SyntaxError,TypeError,URIError,AggregateError,globalThis.DOMException,globalThis.AssertionError,globalThis.SystemError].filter(Boolean).map(e=>[e.name,e]),errorConstructors=new Map(list);var NonError=class e extends Error{constructor(t){super(e._prepareSuperMessage(t)),this.name=`NonError`}static _prepareSuperMessage(e){try{return JSON.stringify(e)}catch{return String(e)}}};const errorProperties=[{property:`name`,enumerable:!1},{property:`message`,enumerable:!1},{property:`stack`,enumerable:!1},{property:`code`,enumerable:!0},{property:`cause`,enumerable:!1},{property:`errors`,enumerable:!1}],toJsonWasCalled=/* @__PURE__ */ new WeakSet,toJSON=e=>{toJsonWasCalled.add(e);let t=e.toJSON();return toJsonWasCalled.delete(e),t},newError=e=>{let t=errorConstructors.get(e)??Error;return t===AggregateError?new t([]):new t},destroyCircular=({from:e,seen:t,to:r,forceEnumerable:i,maxDepth:a,depth:s,useToJSON:C,serialize:L})=>{if(r||=Array.isArray(e)?[]:!L&&isErrorLike(e)?newError(e.name):{},t.push(e),s>=a)return r;if(C&&typeof e.toJSON==`function`&&!toJsonWasCalled.has(e))return toJSON(e);let $=e=>destroyCircular({from:e,seen:[...t],forceEnumerable:i,maxDepth:a,depth:s,useToJSON:C,serialize:L});for(let[i,a]of Object.entries(e))if(a&&a instanceof Uint8Array&&a.constructor.name===`Buffer`)r[i]=`[object Buffer]`;else if(typeof a==`object`&&a&&typeof a.pipe==`function`)r[i]=`[object Stream]`;else if(typeof a!=`function`){if(!a||typeof a!=`object`){try{r[i]=a}catch{}continue}if(!t.includes(e[i])){s++,r[i]=$(e[i]);continue}r[i]=`[Circular]`}if(L||r instanceof Error)for(let{property:t,enumerable:a}of errorProperties)e[t]!==void 0&&e[t]!==null&&Object.defineProperty(r,t,{value:isErrorLike(e[t])||Array.isArray(e[t])?$(e[t]):e[t],enumerable:i?!0:a,configurable:!0,writable:!0});return r};function serializeError(e,t={}){let{maxDepth:r=1/0,useToJSON:i=!0}=t;return typeof e==`object`&&e?destroyCircular({from:e,seen:[],forceEnumerable:!0,maxDepth:r,depth:0,useToJSON:i,serialize:!0}):typeof e==`function`?`[Function: ${e.name||`anonymous`}]`:e}function deserializeError(e,t={}){let{maxDepth:r=1/0}=t;return e instanceof Error?e:isMinimumViableSerializedError(e)?destroyCircular({from:e,seen:[],to:newError(e.name),maxDepth:r,depth:0,serialize:!1}):new NonError(e)}function isErrorLike(e){return!!e&&typeof e==`object`&&typeof e.name==`string`&&typeof e.message==`string`&&typeof e.stack==`string`}function isMinimumViableSerializedError(e){return!!e&&typeof e==`object`&&typeof e.message==`string`&&!Array.isArray(e)}const releaseApiProxy=releaseProxy;async function consumeAPISync(e){return setupTransferHandlers(),wrapSync(e,await NodeSABSyncReceiveMessageTransport.create())}function consumeAPI(e,t=void 0){setupTransferHandlers();let r;if(typeof process<`u`&&typeof process.versions<`u`&&typeof process.versions.node<`u`){if(`postMessage`in e)r=nodeEndpoint(e);else if(`send`in e&&`addListener`in e)r=nodeProcessEndpoint(e);else throw Error(`consumeAPI: remote does not look like a Worker, MessagePort, or Process`)}else r=e instanceof Worker||e instanceof MessagePort?e:deferredEndpoint(connectWindowApiThroughMessagePort(wrap(windowEndpoint(e,t))));let i=wrap(r),a=proxyClone(i);return new Proxy(a,{get:(e,t)=>t===`isConnected`?async()=>{for(;;)try{await runWithTimeout(i.isConnected(),200);break}catch{}}:i[t]})}async function connectWindowApiThroughMessagePort(e){for(;;)try{return await runWithTimeout(e.isConnected(),200),await e[createEndpoint]()}catch{}}function deferredEndpoint(e){let t,r=!1,i=[],a=[];return e.then(e=>{t=e;for(let{type:e,listener:r,options:a}of i)t.addEventListener(e,r,a);r&&t.start();for(let{message:e,transfer:r}of a)r?t.postMessage(e,r):t.postMessage(e);a.length=0}),{postMessage(e,r){t?r?t.postMessage(e,r):t.postMessage(e):a.push({message:e,transfer:r})},addEventListener(e,r,a){t?t.addEventListener(e,r,a):i.push({type:e,listener:r,options:a})},removeEventListener(e,r,a){if(t){t.removeEventListener(e,r,a);return}let s=i.findIndex(t=>t.type===e&&t.listener===r&&t.options===a);s!==-1&&i.splice(s,1)},start(){t?t.start():r=!0}}}async function runWithTimeout(e,t){return new Promise((r,i)=>{let a=setTimeout(i,t);e.then(e=>{clearTimeout(a),r(e)},e=>{clearTimeout(a),i(e)})})}function exposeAPI(e,t,r){let{setReady:i,setFailed:a,exposedApi:s}=prepareForExpose(e,t),C;if(r){if(`addEventListener`in r)C=r;else if(`postMessage`in r)C=nodeEndpoint(r);else if(`send`in r&&`addListener`in r)C=nodeProcessEndpoint(r);else throw Error(`exposeAPI: targetWorker does not look like a Worker, MessagePort, or Process`)}else C=typeof window<`u`?windowEndpoint(self.parent):void 0;return expose(s,C),[i,a,s]}async function exposeSyncAPI(e,t){let{setReady:r,setFailed:i,exposedApi:a}=prepareForExpose(e),s=await NodeSABSyncReceiveMessageTransport.create();return exposeSync(a,nodeEndpoint(t),s),[r,i,a]}function prepareForExpose(e,t){setupTransferHandlers();let r=Promise.resolve(),i,a,s=new Promise((e,t)=>{i=e,a=t}),C=proxyClone(e),L=new Proxy(C,{get:(e,i)=>i===`isConnected`?()=>r:i===`isReady`?()=>s:i in e?e[i]:t?.[i]});return{setReady:i,setFailed:a,exposedApi:L}}let isTransferHandlersSetup=!1;function setupTransferHandlers(){if(isTransferHandlersSetup)return;isTransferHandlersSetup=!0,transferHandlers.set(`EVENT`,{canHandle:e=>e instanceof CustomEvent,serialize:e=>[{detail:e.detail},[]],deserialize:e=>e}),transferHandlers.set(`FUNCTION`,{canHandle:e=>typeof e==`function`,serialize(e){let{port1:t,port2:r}=new MessageChannel;return expose(e,t),[r,[r]]},deserialize(e){return e.start(),wrap(e)}}),transferHandlers.set(`MESSAGE_PORT`,{canHandle:e=>e instanceof MessagePort,serialize(e){return[e,[e]]},deserialize(e){return e}});let e={canHandle:e=>typeof ReadableStream<`u`&&e instanceof ReadableStream,serialize(e){if(supportsTransferableStreams())return[{stream:e},[e]];let t=streamToPort(e);return[{port:t},[t]]},deserialize(e){return e.stream||portToStream(e.port)}};transferHandlers.set(`READABLE_STREAM`,e),transferHandlers.set(`EVENT_WITH_READABLE_STDIN`,{canHandle:t=>typeof t==`object`&&!!t&&A$2 in t&&t[A$2]===!0&&`type`in t&&typeof t.type==`string`&&`stdin`in t&&e.canHandle(t.stdin),serialize(t){let[r,i]=e.serialize(t.stdin);return[{...t,stdin:r},i]},deserialize(t){return{...t,stdin:e.deserialize(t.stdin),[A$2]:!0}}}),transferHandlers.set(`PHPResponse`,{canHandle:e=>typeof e==`object`&&!!e&&`headers`in e&&`bytes`in e&&`errors`in e&&`exitCode`in e&&`httpStatusCode`in e,serialize(e){let t=e.toRawData(),r=[];return t.bytes.buffer.byteLength>0&&r.push(t.bytes.buffer),[t,r]},deserialize(e){return PHPResponse.fromRawData(e)}});let t=transferHandlers.get(`throw`),r=t?.serialize;t.serialize=({value:e})=>{let t=r({value:e});return e.response&&(t[0].value.response=e.response),e.source&&(t[0].value.source=e.source),t},transferHandlers.set(`StreamedPHPResponse`,{canHandle:e=>e instanceof StreamedPHPResponse,serialize(e){let t=supportsTransferableStreams(),r=promiseToPort(e.exitCode),i=e.getHeadersStream();if(t)return[{__type:`StreamedPHPResponse`,headers:i,stdout:e.stdout,stderr:e.stderr,exitCodePort:r},[i,e.stdout,e.stderr,r]];let a=streamToPort(i),s=streamToPort(e.stdout),C=streamToPort(e.stderr);return[{__type:`StreamedPHPResponse`,headersPort:a,stdoutPort:s,stderrPort:C,exitCodePort:r},[a,s,C,r]]},deserialize(e){if(e.headers&&e.stdout&&e.stderr){let t=portToPromise(e.exitCodePort);return new StreamedPHPResponse(e.headers,e.stdout,e.stderr,t)}let t=portToStream(e.headersPort),r=portToStream(e.stdoutPort),i=portToStream(e.stderrPort),a=portToPromise(e.exitCodePort);return new StreamedPHPResponse(t,r,i,a)}})}let _cachedSupportsTransferableStreams;function supportsTransferableStreams(){if(typeof ReadableStream>`u`&&(_cachedSupportsTransferableStreams=!1),_cachedSupportsTransferableStreams===void 0)try{let{port1:e}=new MessageChannel,t=new ReadableStream;e.postMessage(t,[t]);try{e.close()}catch{}_cachedSupportsTransferableStreams=!0}catch{_cachedSupportsTransferableStreams=!1}return _cachedSupportsTransferableStreams}function streamToPort(e){let{port1:t,port2:r}=new MessageChannel,i=e.getReader(),a=e=>{var t;e.data?.t===`cancel`&&i.cancel().catch(()=>{})};return t.addEventListener(`message`,a),t.start(),(async()=>{try{for(;;){let{done:e,value:r}=await i.read();if(e){try{t.postMessage({t:`close`})}catch{}try{t.close()}catch{}break}if(r){let e=r.slice(),i=e.buffer;try{t.postMessage({t:`chunk`,b:i},[i])}catch{t.postMessage({t:`chunk`,b:e.buffer.slice(0)})}}}}catch(e){try{t.postMessage({t:`error`,m:e?.message||String(e)})}catch{}}finally{t.removeEventListener(`message`,a);try{t.close()}catch{}}})(),r}function portToStream(e){return new ReadableStream({start(t){let r=e=>{let r=e.data;if(r)switch(r.t){case`chunk`:try{t.enqueue(new Uint8Array(r.b))}catch{i()}break;case`close`:safeStreamClose(t),i();break;case`error`:safeStreamError(t,Error(r.m||`Stream error`)),i()}},i=()=>{var t;try{(t=e.removeEventListener)==null||t.call(e,`message`,r)}catch{}try{e.onmessage=null}catch{}try{e.close()}catch{}};e.addEventListener?e.addEventListener(`message`,r):e.on?e.on(`message`,e=>r({data:e})):e.onmessage=r,typeof e.start==`function`&&e.start()},cancel(){try{e.postMessage({t:`cancel`})}catch{}try{e.close()}catch{}}})}function promiseToPort(e){let{port1:t,port2:r}=new MessageChannel;return e.then(e=>{try{t.postMessage({t:`resolve`,v:e})}catch{}}).catch(e=>{try{t.postMessage({t:`reject`,m:e?.message||String(e)})}catch{}}).finally(()=>{try{t.close()}catch{}}),r}function portToPromise(e){return new Promise((t,r)=>{let i=e=>{let i=e.data;i&&(i.t===`resolve`?(a(),t(i.v)):i.t===`reject`&&(a(),r(Error(i.m||``))))},a=()=>{var t;try{(t=e.removeEventListener)==null||t.call(e,`message`,i)}catch{}try{e.onmessage=null}catch{}try{e.close()}catch{}};e.addEventListener?e.addEventListener(`message`,i):e.on?e.on(`message`,e=>i({data:e})):e.onmessage=i,typeof e.start==`function`&&e.start()})}const throwTransferHandler=transferHandlers.get(`throw`),throwTransferHandlerCustom={canHandle:throwTransferHandler.canHandle,serialize:({value:e})=>{let t;return e instanceof Error?(t={isError:!0,value:serializeError(e)},t.value.originalErrorClassName=e.constructor.name):t={isError:!1,value:e},[t,[]]},deserialize:e=>{if(e.isError){let t=deserializeError(e.value),r=/* @__PURE__ */ Error(`Comlink method call failed`),i=t;for(;i.cause;)i=i.cause;throw i.cause=r,t}throw e.value}};transferHandlers.set(`throw`,throwTransferHandlerCustom);function proxyClone(e){return new Proxy(e,{get(e,t){switch(typeof e[t]){case`function`:return(...r)=>e[t](...r);case`object`:return e[t]===null?e[t]:proxyClone(e[t]);case`undefined`:case`number`:case`string`:return e[t];default:return proxy(e[t])}}})}function safeStreamError(e,t){try{e.error(t)}catch{}}function safeStreamClose(e){try{e.close()}catch{}}const MAX_ADDRESSABLE_FILE_OFFSET=BigInt(2**53-1);var IntervalNode=class{constructor(e){this.left=null,this.right=null,this.range=e,this.max=e.end}},FileLockIntervalTree=class{constructor(){this.root=null}isEmpty(){return this.root===null}insert(e){this.root=this.insertNode(this.root,e)}findOverlapping(e){let t=[];return this.findOverlappingRanges(this.root,e,t),t}remove(e){this.root=this.removeNode(this.root,e)}findLocksForProcess(e){let t=[];return this.findLocksForProcessInNode(this.root,e,t),t}findStrictestExistingLockType(){let e=`unlocked`,t=r=>{if(r){if(r.range.type===`exclusive`){e=`exclusive`;return}r.range.type===`shared`&&(e=`shared`),t(r.left),t(r.right)}};return t(this.root),e}insertNode(e,t){return e?(t.start<e.range.start?e.left=this.insertNode(e.left,t):e.right=this.insertNode(e.right,t),e.max=this.bigintMax(e.max,t.end),e):new IntervalNode(t)}bigintMax(...e){return e.reduce((e,t)=>t>e?t:e,e[0])}findOverlappingRanges(e,t,r){e&&(this.doRangesOverlap(e.range,t)&&r.push(e.range),e.left&&e.left.max>=t.start&&this.findOverlappingRanges(e.left,t,r),e.right&&e.range.start<=t.end&&this.findOverlappingRanges(e.right,t,r))}doRangesOverlap(e,t){return e.start<t.end&&t.start<e.end}removeNode(e,t){if(!e)return null;if(this.areRangesEqual(e.range,t)){if(!e.left)return e.right;if(!e.right)return e.left;let t=this.findMin(e.right);e.range=t.range,e.right=this.removeNode(e.right,t.range)}else t.start<e.range.start?e.left=this.removeNode(e.left,t):e.right=this.removeNode(e.right,t);return e.max=e.range.end,e.left&&(e.max=this.bigintMax(e.max,e.left.max)),e.right&&(e.max=this.bigintMax(e.max,e.right.max)),e}findMin(e){let t=e;for(;t.left;)t=t.left;return t}areRangesEqual(e,t){return e.start===t.start&&e.end===t.end&&e.pid===t.pid&&e.fd===t.fd}findLocksForProcessInNode(e,t,r){e&&(e.range.pid===t&&r.push(e.range),this.findLocksForProcessInNode(e.left,t,r),this.findLocksForProcessInNode(e.right,t,r))}},FileLockManagerInMemory=class{constructor(){this.locks=/* @__PURE__ */ new Map}lockWholeFile(e,t){if(this.locks.get(e)===void 0){if(t.type===`unlock`)return!0;this.locks.set(e,new FileLock)}let r=this.locks.get(e).lockWholeFile(t);return this.forgetPathIfUnlocked(e),r}lockFileByteRange(e,t){if(!this.locks.has(e)){if(t.type===`unlocked`)return!0;this.locks.set(e,new FileLock)}return this.locks.get(e).lockFileByteRange(t)}findFirstConflictingByteRangeLock(e,t){let r=this.locks.get(e);if(r!==void 0)return r.findFirstConflictingByteRangeLock(t)}releaseLocksForProcess(e){for(let[t,r]of this.locks.entries())r.releaseLocksForProcess(e),this.forgetPathIfUnlocked(t)}releaseLocksOnFdClose(e,t,r){let i=this.locks.get(r);i&&(i.releaseLocksOnFdClose(e,t),this.forgetPathIfUnlocked(r))}forgetPathIfUnlocked(e){let t=this.locks.get(e);t&&t.isUnlocked()&&this.locks.delete(e)}},FileLock=class{constructor(){this.rangeLocks=new FileLockIntervalTree,this.wholeFileLock={type:`unlocked`}}lockWholeFile(e){if(e.type===`unlock`)return this.wholeFileLock.type===`unlocked`||(this.wholeFileLock.type===`exclusive`&&this.wholeFileLock.pid===e.pid&&this.wholeFileLock.fd===e.fd?this.wholeFileLock={type:`unlocked`}:this.wholeFileLock.type===`shared`&&this.wholeFileLock.pidFds.has(e.pid)&&this.wholeFileLock.pidFds.get(e.pid).has(e.fd)&&(this.wholeFileLock.pidFds.get(e.pid).delete(e.fd),this.wholeFileLock.pidFds.get(e.pid).size===0&&this.wholeFileLock.pidFds.delete(e.pid),this.wholeFileLock.pidFds.size===0&&(this.wholeFileLock={type:`unlocked`}))),!0;if(this.isThereAConflictWithRequestedWholeFileLock(e))return!1;if(e.type===`exclusive`)return this.wholeFileLock={type:`exclusive`,pid:e.pid,fd:e.fd},!0;if(e.type===`shared`){this.wholeFileLock.type!==`shared`&&(this.wholeFileLock={type:`shared`,pidFds:/* @__PURE__ */ new Map});let t=this.wholeFileLock;return t.pidFds.has(e.pid)||t.pidFds.set(e.pid,/* @__PURE__ */ new Set),t.pidFds.get(e.pid).add(e.fd),!0}throw Error(`Unexpected wholeFileLock() op: '${e.type}'`)}lockFileByteRange(e){if(e.start===e.end&&(e={...e,end:MAX_ADDRESSABLE_FILE_OFFSET}),e.type===`unlocked`){let t=this.rangeLocks.findOverlapping(e).filter(t=>t.pid===e.pid);for(let r of t)this.rangeLocks.remove(r),r.start<e.start&&this.rangeLocks.insert({...r,end:e.start}),r.end>e.end&&this.rangeLocks.insert({...r,start:e.end});return!0}if(this.isThereAConflictWithRequestedRangeLock(e))return!1;let t=this.rangeLocks.findOverlapping(e).filter(t=>t.pid===e.pid),r=e.start,i=e.end;for(let e of t)this.rangeLocks.remove(e),e.start<r&&(r=e.start),e.end>i&&(i=e.end);let a={...e,start:r,end:i};return this.rangeLocks.insert(a),!0}findFirstConflictingByteRangeLock(e){e.start===e.end&&(e={...e,end:MAX_ADDRESSABLE_FILE_OFFSET});let t=this.rangeLocks.findOverlapping(e).find(t=>t.pid!==e.pid&&(e.type===`exclusive`||t.type===`exclusive`));if(t)return t;if(this.wholeFileLock.type!==`unlocked`&&(this.wholeFileLock.type===`exclusive`||e.type===`exclusive`))return{type:this.wholeFileLock.type,start:0n,end:0n,pid:-1}}releaseLocksForProcess(e){for(let t of this.rangeLocks.findLocksForProcess(e))this.lockFileByteRange({...t,type:`unlocked`});if(this.wholeFileLock.type===`exclusive`&&this.wholeFileLock.pid===e)this.lockWholeFile({pid:e,fd:this.wholeFileLock.fd,type:`unlock`});else if(this.wholeFileLock.type===`shared`&&this.wholeFileLock.pidFds.has(e))for(let t of this.wholeFileLock.pidFds.get(e))this.lockWholeFile({pid:e,fd:t,type:`unlock`})}releaseLocksOnFdClose(e,t){for(let t of this.rangeLocks.findLocksForProcess(e))this.lockFileByteRange({...t,type:`unlocked`});this.lockWholeFile({pid:e,fd:t,type:`unlock`})}isUnlocked(){return this.wholeFileLock.type===`unlocked`&&this.rangeLocks.isEmpty()}isThereAConflictWithRequestedRangeLock(e){return this.findFirstConflictingByteRangeLock(e)!==void 0}isThereAConflictWithRequestedWholeFileLock(e){return e.type===`exclusive`?!!(this.wholeFileLock.type===`exclusive`&&(this.wholeFileLock.fd!==e.fd||this.wholeFileLock.pid!==e.pid)||this.wholeFileLock.type===`shared`&&Array.from(this.wholeFileLock.pidFds).some(([t,r])=>t!==e.pid||Array.from(r).some(t=>t!==e.fd))||this.rangeLocks.findOverlapping({start:0n,end:MAX_ADDRESSABLE_FILE_OFFSET}).length>0):e.type===`shared`?this.wholeFileLock.type===`exclusive`&&(this.wholeFileLock.pid!==e.pid||this.wholeFileLock.fd!==e.fd)||this.rangeLocks.findOverlapping({start:0n,end:MAX_ADDRESSABLE_FILE_OFFSET}).filter(e=>e.type===`exclusive`).length>0:!1}},FileLockManagerComposite=class{constructor({nativeLockManager:e,wasmLockManager:t}){this.nativeLockManager=e,this.wasmLockManager=t}lockWholeFile(e,t){if(t.type!==`unlock`){let r,i;try{if(r=this.nativeLockManager.lockWholeFile(e,t),!r)return!1;i=this.wasmLockManager.lockWholeFile(e,t)}catch(e){T$1.error(`Unexpected error in lockWholeFile()`,e)}finally{r&&!i&&this.nativeLockManager.lockWholeFile(e,{...t,type:`unlock`})}return!!r&&!!i}try{this.wasmLockManager.lockWholeFile(e,t)}catch(e){T$1.error(`Unexpected error unlocking whole file with in-memory lock manager`,e)}try{this.nativeLockManager.lockWholeFile(e,t)}catch(e){T$1.error(`Unexpected error unlocking whole file with native lock manager`,e)}return!0}lockFileByteRange(e,t,r){if(t.type!==`unlocked`){let i,a;try{if(i=this.nativeLockManager.lockFileByteRange(e,t,r),!i)return!1;a=this.wasmLockManager.lockFileByteRange(e,t,r)}catch(e){T$1.error(`Unexpected error in lockFileByteRange()`,e)}finally{i&&!a&&this.nativeLockManager.lockFileByteRange(e,{...t,type:`unlocked`},!1)}return!!i&&!!a}try{this.wasmLockManager.lockFileByteRange(e,t,r)}catch(e){T$1.error(`Unexpected error unlocking byte range with in-memory lock manager`,e)}try{this.nativeLockManager.lockFileByteRange(e,t,r)}catch(e){T$1.error(`Unexpected error unlocking byte range with native lock manager`,e)}return!0}findFirstConflictingByteRangeLock(e,t){try{return this.nativeLockManager.findFirstConflictingByteRangeLock(e,t)||this.wasmLockManager.findFirstConflictingByteRangeLock(e,t)}catch(e){T$1.error(`Unexpected error in findFirstConflictingByteRangeLock()`,e);return}}releaseLocksForProcess(e){try{this.wasmLockManager.releaseLocksForProcess(e)}catch(e){T$1.error(`Unexpected error in wasmLockManager.releaseLocksForProcess()`,e)}try{this.nativeLockManager.releaseLocksForProcess(e)}catch(e){T$1.error(`Unexpected error in nativeLockManager.releaseLocksForProcess()`,e)}}releaseLocksOnFdClose(e,t,r){try{this.wasmLockManager.releaseLocksOnFdClose(e,t,r)}catch(e){T$1.error(`Unexpected error in wasmLockManager.releaseLocksOnFdClose()`,e)}try{this.nativeLockManager.releaseLocksOnFdClose(e,t,r)}catch(e){T$1.error(`Unexpected error in nativeLockManager.releaseLocksOnFdClose()`,e)}}};function createObjectPoolProxy(e){if(e.length===0)throw Error(`At least one instance is required`);let t=[...e],r=[];function i(){let e=t.shift();return e===void 0?new Promise(e=>{r.push(e)}):Promise.resolve(e)}function a(e){let i=r.shift();i?i(e):t.push(e)}function s(e){return i().then(t=>{let r=e=>{let r=e?.finished;return r&&typeof r.then==`function`?Promise.resolve(r).then(()=>a(t),()=>a(t)):a(t),e},i;try{i=e(t)}catch(e){throw a(t),e}return i!=null&&typeof i.then==`function`?i.then(e=>r(e),e=>{throw a(t),e}):r(i)})}return new Proxy({},{get(e,t){if(t in e)return e[t];if(t!==`then`)return new Proxy(function(){},{apply(e,r,i){return s(e=>e[t](...i))},get(e,r){if(r===`then`)return(e,r)=>s(e=>e[t]).then(e,r)}})}})}const maxValueForSigned32BitInteger=2**31-1;var ProcessIdAllocator=class{constructor(e=1,t=maxValueForSigned32BitInteger){this.claimed=/* @__PURE__ */ new Set,this.initialId=e,this.maxId=t,this.nextId=e}claim(){let e=this.maxId-this.initialId+1;for(let t=0;t<e;t++)if(this.claimed.has(this.nextId))this.nextId++,this.nextId>this.maxId&&(this.nextId=this.initialId);else return this.claimed.add(this.nextId),this.nextId;throw Error(`Unable to find free process ID after ${e} tries.`)}release(e){return this.claimed.has(e)?(this.claimed.delete(e),!0):!1}};async function m$1(e,t){let r;return r=[`GET`,`HEAD`].includes(e.method)?void 0:`body`in t?t.body:!e.bodyUsed&&e.body?e.body:await e.arrayBuffer(),new Request(t.url||e.url,{signal:e.signal,body:r,method:e.method,headers:e.headers,referrer:e.referrer,referrerPolicy:e.referrerPolicy,mode:e.mode===`navigate`?`same-origin`:e.mode,credentials:e.credentials,cache:e.cache,redirect:e.redirect,integrity:e.integrity,...r instanceof ReadableStream&&{duplex:`half`},...t})}let h;async function P$1(){if(h!==void 0)return h;try{let e=new ReadableStream({start(e){e.close()}});await fetch(`data:,`,{method:`POST`,body:e,duplex:`half`}),h=!0}catch{h=!1}return h}var v=class extends Error{constructor(e,t,r){super(`Could not fetch ${e} – your network appears to be blocking this request (HTTP ${t}). This often happens on school, university, or corporate networks. Try switching to a different network or using a VPN.`),this.name=`FirewallInterferenceError`,this.url=e,this.status=t,this.statusText=r}};const O=`X-Playground-Cors-Proxy`,S$1=/* @__PURE__ */ new Map([[`api.anthropic.com`,{"anthropic-dangerous-direct-browser-access":`true`}],[`api.openai.com`,{}],[`generativelanguage.googleapis.com`,{}]]);async function F$1(e,t,r,i){var a;let s=typeof e==`string`?new Request(e,t):e,C=i?new URL(i):null,L=C?new URL(s.url,C):new URL(s.url);if(D$1(L))return L.protocol===`http:`&&s.body&&(s=await m$1(s,{body:await B$1(s),keepalive:s.keepalive})),await fetch(s);if(k$1(L))return s=await q(s,L),await fetch(s);if(L.protocol===`http:`){L.protocol=`https:`;let e=L.toString();s=await m$1(s,{url:e}),L=new URL(e)}if(!r||C&&L.protocol===C.protocol&&L.hostname===C.hostname&&L.port===C.port&&L.pathname.startsWith(C.pathname))return await fetch(s);let $=s.clone();try{return await fetch(s)}catch{let e=new Headers(s.headers),t=e.get(`x-cors-proxy-allowed-request-headers`)?.split(`,`)||[],i=t.includes(`authorization`)||t.includes(`cookie`),a=e.get(`content-type`);a&&a.toLowerCase().includes(`multipart/form-data`)&&(e.set(`x-cors-proxy-content-type`,a),e.set(`content-type`,`application/octet-stream`));let C=null,L=s.method.toUpperCase();L!==`GET`&&L!==`HEAD`&&(C=await P$1()?$.body:await $.arrayBuffer()),C instanceof ReadableStream&&new URL(r,import.meta.url).protocol===`http:`&&(C=await new Response(C).arrayBuffer());let ue=await m$1(s,{url:`${r}${s.url}`,headers:e,body:C,...i&&{credentials:`include`}}),de=await fetch(ue);if(!de.headers.has(O))throw new v(s.url,de.status,de.statusText);return de}}async function B$1(e){let{signal:t}=e,r=()=>t.reason??new DOMException(`The request was aborted.`,`AbortError`);if(t.aborted)throw r();let i=e.body.getReader(),a=()=>{i.cancel(t.reason).catch(()=>{})};t.addEventListener(`abort`,a,{once:!0});let s=[],C=0;try{for(;;){let{value:e,done:t}=await i.read();if(t)break;s.push(e.slice()),C+=e.byteLength}}finally{t.removeEventListener(`abort`,a)}if(t.aborted)throw r();let L=new Uint8Array(C),$=0;for(let e of s)L.set(e,$),$+=e.byteLength;return L.buffer}function D$1(e){return e.hostname===`localhost`||e.hostname.endsWith(`.localhost`)||e.hostname===`127.0.0.1`||e.hostname===`[::1]`||e.hostname===`::1`}function k$1(e){return e.protocol===`https:`&&S$1.has(e.hostname)}async function q(e,t){let r=S$1.get(t.hostname);if(!r)return e;let i=new Headers(e.headers);for(let[e,t]of Object.entries(r))i.has(e)||i.set(e,t);return await m$1(e,{headers:i})}function R(e=fetch){let t={};return async function(r,i){if(!t[r]){t[r]={responsePromise:e(r,i),async nextResponse(){let e=await t[r].responsePromise,[i,a]=t[r].unlockedBodyStream.tee();return t[r].unlockedBodyStream=i,new Response(a,{status:e.status,statusText:e.statusText,headers:e.headers})}};let a=await t[r].responsePromise;t[r].unlockedBodyStream=a.body}return t[r].nextResponse()}}var vacio_exports=/* @__PURE__ */ __exportAll({default:()=>``,getIntlExtensionPath:()=>getIntlExtensionPath,getPHPLoaderModule:()=>getPHPLoaderModule,jspi:()=>jspi});async function getPHPLoaderModule(){throw Error(`Versión de PHP no incluida en la demo`)}async function getIntlExtensionPath(){throw Error(`La extensión intl no está incluida en la demo`)}async function jspi(){return!1}var vacio_default=``;const N=new v$2({concurrency:15});async function tt(){let e=rt(),t;for(let r of e)try{return await import(
/* @vite-ignore */
r)}catch(e){t=e}throw Error("PHP next assets are missing. Run `npm run sync:php-next` before using PHP next locally.",{cause:t})}function rt(){var e,t;let r=globalThis.location?.origin||``,i=(globalThis.location?.pathname||`/`).startsWith(`/website-server/`)?`/website-server/`:`/`;return Array.from(/* @__PURE__ */ new Set([`${r}${i}php-next/index.js`,`${r}/website-server/php-next/index.js`,`${r}/php-next/index.js`]))}async function nt(e=LatestSupportedPHPVersion,t=`asyncify`){switch(e){case`next`:return(await tt()).getPHPLoaderModule(t);case`8.5`:return(await Promise.resolve().then(()=>vacio_exports)).getPHPLoaderModule();case`8.4`:return(await Promise.resolve().then(()=>vacio_exports)).getPHPLoaderModule();case`8.3`:return(await import(`./web-8-3-DFq5wzqJ.js`)).getPHPLoaderModule();case`8.2`:return(await Promise.resolve().then(()=>vacio_exports)).getPHPLoaderModule();case`8.1`:return(await Promise.resolve().then(()=>vacio_exports)).getPHPLoaderModule();case`8.0`:return(await Promise.resolve().then(()=>vacio_exports)).getPHPLoaderModule();case`7.4`:return(await Promise.resolve().then(()=>vacio_exports)).getPHPLoaderModule();case`5.2`:return(await Promise.resolve().then(()=>vacio_exports)).getPHPLoaderModule()}throw Error(`Unsupported PHP version ${e}`)}function I(e){return Object.fromEntries(Object.entries(e).map(([e,t])=>[t,e]))}function U(e){return new Uint8Array([e>>8&255,e&255])}function P(e){return new Uint8Array([e>>16&255,e>>8&255,e&255])}function ie(e){let t=/* @__PURE__ */ new ArrayBuffer(8);return new DataView(t).setBigUint64(0,BigInt(e),!1),new Uint8Array(t)}var b=class{constructor(e){this.offset=0,this.buffer=e,this.view=new DataView(e)}readUint8(){let e=this.view.getUint8(this.offset);return this.offset+=1,e}readUint16(){let e=this.view.getUint16(this.offset);return this.offset+=2,e}readUint32(){let e=this.view.getUint32(this.offset);return this.offset+=4,e}readUint8Array(e){let t=this.buffer.slice(this.offset,this.offset+e);return this.offset+=e,new Uint8Array(t)}isFinished(){return this.offset>=this.buffer.byteLength}},G=class{constructor(e){this.offset=0,this.buffer=new ArrayBuffer(e),this.uint8Array=new Uint8Array(this.buffer),this.view=new DataView(this.buffer)}writeUint8(e){this.view.setUint8(this.offset,e),this.offset+=1}writeUint16(e){this.view.setUint16(this.offset,e),this.offset+=2}writeUint32(e){this.view.setUint32(this.offset,e),this.offset+=4}writeUint8Array(e){this.uint8Array.set(e,this.offset),this.offset+=e.length}};const k={server_name:0,max_fragment_length:1,client_certificate_url:2,trusted_ca_keys:3,truncated_hmac:4,status_request:5,user_mapping:6,client_authz:7,server_authz:8,cert_type:9,supported_groups:10,ec_point_formats:11,srp:12,signature_algorithms:13,use_srtp:14,heartbeat:15,application_layer_protocol_negotiation:16,status_request_v2:17,signed_certificate_timestamp:18,client_certificate_type:19,server_certificate_type:20,padding:21,encrypt_then_mac:22,extended_master_secret:23,token_binding:24,cached_info:25,tls_its:26,compress_certificate:27,record_size_limit:28,pwd_protect:29,pwo_clear:30,password_salt:31,ticket_pinning:32,tls_cert_with_extern_psk:33,delegated_credential:34,session_ticket:35,TLMSP:36,TLMSP_proxying:37,TLMSP_delegate:38,supported_ekt_ciphers:39,pre_shared_key:41,early_data:42,supported_versions:43,cookie:44,psk_key_exchange_modes:45,reserved:46,certificate_authorities:47,oid_filters:48,post_handshake_auth:49,signature_algorithms_cert:50,key_share:51,transparency_info:52,connection_id:54,renegotiation_info:65281},st=I(k),ye={host_name:0},it=I(ye);var me=class{static decodeFromClient(e){let t=new DataView(e.buffer),r=0,i=t.getUint16(r);r+=2;let a=[];for(;r<i+2;){let i=e[r];r+=1;let s=t.getUint16(r);r+=2;let C=e.slice(r,r+s);switch(r+=s,i){case ye.host_name:a.push({name_type:it[i],name:{host_name:new TextDecoder().decode(C)}});break;default:throw Error(`Unsupported name type ${i}`)}}return{server_name_list:a}}static encodeForClient(e){if(e!=null&&e.server_name_list.length)throw Error(`Encoding non-empty lists for ClientHello is not supported yet. Only empty lists meant for ServerHello are supported today.`);let t=new G(4);return t.writeUint16(k.server_name),t.writeUint16(0),t.uint8Array}};const Le={uncompressed:0,ansiX962_compressed_prime:1,ansiX962_compressed_char2:2},ae=I(Le);var ge=class{static decodeFromClient(e){let t=new b(e.buffer),r=t.readUint8(),i=[];for(let e=0;e<r;e++){let e=t.readUint8();e in ae&&i.push(ae[e])}return i}static encodeForClient(e){let t=new G(6);return t.writeUint16(k.ec_point_formats),t.writeUint16(2),t.writeUint8(1),t.writeUint8(Le[e]),t.uint8Array}};const Ie={decodeFromClient(e){let t=e[0]??0;return{renegotiatedConnection:e.slice(1,1+t)}},encodeForClient(){let e=k.renegotiation_info,t=new Uint8Array([0]);return new Uint8Array([e>>8&255,e&255,0,t.length,...t])}},Ke={TLS1_CK_PSK_WITH_RC4_128_SHA:138,TLS1_CK_PSK_WITH_3DES_EDE_CBC_SHA:139,TLS1_CK_PSK_WITH_AES_128_CBC_SHA:140,TLS1_CK_PSK_WITH_AES_256_CBC_SHA:141,TLS1_CK_DHE_PSK_WITH_RC4_128_SHA:142,TLS1_CK_DHE_PSK_WITH_3DES_EDE_CBC_SHA:143,TLS1_CK_DHE_PSK_WITH_AES_128_CBC_SHA:144,TLS1_CK_DHE_PSK_WITH_AES_256_CBC_SHA:145,TLS1_CK_RSA_PSK_WITH_RC4_128_SHA:146,TLS1_CK_RSA_PSK_WITH_3DES_EDE_CBC_SHA:147,TLS1_CK_RSA_PSK_WITH_AES_128_CBC_SHA:148,TLS1_CK_RSA_PSK_WITH_AES_256_CBC_SHA:149,TLS1_CK_PSK_WITH_AES_128_GCM_SHA256:168,TLS1_CK_PSK_WITH_AES_256_GCM_SHA384:169,TLS1_CK_DHE_PSK_WITH_AES_128_GCM_SHA256:170,TLS1_CK_DHE_PSK_WITH_AES_256_GCM_SHA384:171,TLS1_CK_RSA_PSK_WITH_AES_128_GCM_SHA256:172,TLS1_CK_RSA_PSK_WITH_AES_256_GCM_SHA384:173,TLS1_CK_PSK_WITH_AES_128_CBC_SHA256:174,TLS1_CK_PSK_WITH_AES_256_CBC_SHA384:175,TLS1_CK_PSK_WITH_NULL_SHA256:176,TLS1_CK_PSK_WITH_NULL_SHA384:177,TLS1_CK_DHE_PSK_WITH_AES_128_CBC_SHA256:178,TLS1_CK_DHE_PSK_WITH_AES_256_CBC_SHA384:179,TLS1_CK_DHE_PSK_WITH_NULL_SHA256:180,TLS1_CK_DHE_PSK_WITH_NULL_SHA384:181,TLS1_CK_RSA_PSK_WITH_AES_128_CBC_SHA256:182,TLS1_CK_RSA_PSK_WITH_AES_256_CBC_SHA384:183,TLS1_CK_RSA_PSK_WITH_NULL_SHA256:184,TLS1_CK_RSA_PSK_WITH_NULL_SHA384:185,TLS1_CK_PSK_WITH_NULL_SHA:44,TLS1_CK_DHE_PSK_WITH_NULL_SHA:45,TLS1_CK_RSA_PSK_WITH_NULL_SHA:46,TLS1_CK_RSA_WITH_AES_128_SHA:47,TLS1_CK_DH_DSS_WITH_AES_128_SHA:48,TLS1_CK_DH_RSA_WITH_AES_128_SHA:49,TLS1_CK_DHE_DSS_WITH_AES_128_SHA:50,TLS1_CK_DHE_RSA_WITH_AES_128_SHA:51,TLS1_CK_ADH_WITH_AES_128_SHA:52,TLS1_CK_RSA_WITH_AES_256_SHA:53,TLS1_CK_DH_DSS_WITH_AES_256_SHA:54,TLS1_CK_DH_RSA_WITH_AES_256_SHA:55,TLS1_CK_DHE_DSS_WITH_AES_256_SHA:56,TLS1_CK_DHE_RSA_WITH_AES_256_SHA:57,TLS1_CK_ADH_WITH_AES_256_SHA:58,TLS1_CK_RSA_WITH_NULL_SHA256:59,TLS1_CK_RSA_WITH_AES_128_SHA256:60,TLS1_CK_RSA_WITH_AES_256_SHA256:61,TLS1_CK_DH_DSS_WITH_AES_128_SHA256:62,TLS1_CK_DH_RSA_WITH_AES_128_SHA256:63,TLS1_CK_DHE_DSS_WITH_AES_128_SHA256:64,TLS1_CK_RSA_WITH_CAMELLIA_128_CBC_SHA:65,TLS1_CK_DH_DSS_WITH_CAMELLIA_128_CBC_SHA:66,TLS1_CK_DH_RSA_WITH_CAMELLIA_128_CBC_SHA:67,TLS1_CK_DHE_DSS_WITH_CAMELLIA_128_CBC_SHA:68,TLS1_CK_DHE_RSA_WITH_CAMELLIA_128_CBC_SHA:69,TLS1_CK_ADH_WITH_CAMELLIA_128_CBC_SHA:70,TLS1_CK_DHE_RSA_WITH_AES_128_SHA256:103,TLS1_CK_DH_DSS_WITH_AES_256_SHA256:104,TLS1_CK_DH_RSA_WITH_AES_256_SHA256:105,TLS1_CK_DHE_DSS_WITH_AES_256_SHA256:106,TLS1_CK_DHE_RSA_WITH_AES_256_SHA256:107,TLS1_CK_ADH_WITH_AES_128_SHA256:108,TLS1_CK_ADH_WITH_AES_256_SHA256:109,TLS1_CK_RSA_WITH_CAMELLIA_256_CBC_SHA:132,TLS1_CK_DH_DSS_WITH_CAMELLIA_256_CBC_SHA:133,TLS1_CK_DH_RSA_WITH_CAMELLIA_256_CBC_SHA:134,TLS1_CK_DHE_DSS_WITH_CAMELLIA_256_CBC_SHA:135,TLS1_CK_DHE_RSA_WITH_CAMELLIA_256_CBC_SHA:136,TLS1_CK_ADH_WITH_CAMELLIA_256_CBC_SHA:137,TLS1_CK_RSA_WITH_SEED_SHA:150,TLS1_CK_DH_DSS_WITH_SEED_SHA:151,TLS1_CK_DH_RSA_WITH_SEED_SHA:152,TLS1_CK_DHE_DSS_WITH_SEED_SHA:153,TLS1_CK_DHE_RSA_WITH_SEED_SHA:154,TLS1_CK_ADH_WITH_SEED_SHA:155,TLS1_CK_RSA_WITH_AES_128_GCM_SHA256:156,TLS1_CK_RSA_WITH_AES_256_GCM_SHA384:157,TLS1_CK_DHE_RSA_WITH_AES_128_GCM_SHA256:158,TLS1_CK_DHE_RSA_WITH_AES_256_GCM_SHA384:159,TLS1_CK_DH_RSA_WITH_AES_128_GCM_SHA256:160,TLS1_CK_DH_RSA_WITH_AES_256_GCM_SHA384:161,TLS1_CK_DHE_DSS_WITH_AES_128_GCM_SHA256:162,TLS1_CK_DHE_DSS_WITH_AES_256_GCM_SHA384:163,TLS1_CK_DH_DSS_WITH_AES_128_GCM_SHA256:164,TLS1_CK_DH_DSS_WITH_AES_256_GCM_SHA384:165,TLS1_CK_ADH_WITH_AES_128_GCM_SHA256:166,TLS1_CK_ADH_WITH_AES_256_GCM_SHA384:167,TLS1_CK_RSA_WITH_AES_128_CCM:49308,TLS1_CK_RSA_WITH_AES_256_CCM:49309,TLS1_CK_DHE_RSA_WITH_AES_128_CCM:49310,TLS1_CK_DHE_RSA_WITH_AES_256_CCM:49311,TLS1_CK_RSA_WITH_AES_128_CCM_8:49312,TLS1_CK_RSA_WITH_AES_256_CCM_8:49313,TLS1_CK_DHE_RSA_WITH_AES_128_CCM_8:49314,TLS1_CK_DHE_RSA_WITH_AES_256_CCM_8:49315,TLS1_CK_PSK_WITH_AES_128_CCM:49316,TLS1_CK_PSK_WITH_AES_256_CCM:49317,TLS1_CK_DHE_PSK_WITH_AES_128_CCM:49318,TLS1_CK_DHE_PSK_WITH_AES_256_CCM:49319,TLS1_CK_PSK_WITH_AES_128_CCM_8:49320,TLS1_CK_PSK_WITH_AES_256_CCM_8:49321,TLS1_CK_DHE_PSK_WITH_AES_128_CCM_8:49322,TLS1_CK_DHE_PSK_WITH_AES_256_CCM_8:49323,TLS1_CK_ECDHE_ECDSA_WITH_AES_128_CCM:49324,TLS1_CK_ECDHE_ECDSA_WITH_AES_256_CCM:49325,TLS1_CK_ECDHE_ECDSA_WITH_AES_128_CCM_8:49326,TLS1_CK_ECDHE_ECDSA_WITH_AES_256_CCM_8:49327,TLS1_CK_RSA_WITH_CAMELLIA_128_CBC_SHA256:186,TLS1_CK_DH_DSS_WITH_CAMELLIA_128_CBC_SHA256:187,TLS1_CK_DH_RSA_WITH_CAMELLIA_128_CBC_SHA256:188,TLS1_CK_DHE_DSS_WITH_CAMELLIA_128_CBC_SHA256:189,TLS1_CK_DHE_RSA_WITH_CAMELLIA_128_CBC_SHA256:190,TLS1_CK_ADH_WITH_CAMELLIA_128_CBC_SHA256:191,TLS1_CK_RSA_WITH_CAMELLIA_256_CBC_SHA256:192,TLS1_CK_DH_DSS_WITH_CAMELLIA_256_CBC_SHA256:193,TLS1_CK_DH_RSA_WITH_CAMELLIA_256_CBC_SHA256:194,TLS1_CK_DHE_DSS_WITH_CAMELLIA_256_CBC_SHA256:195,TLS1_CK_DHE_RSA_WITH_CAMELLIA_256_CBC_SHA256:196,TLS1_CK_ADH_WITH_CAMELLIA_256_CBC_SHA256:197,TLS1_CK_ECDH_ECDSA_WITH_NULL_SHA:49153,TLS1_CK_ECDH_ECDSA_WITH_RC4_128_SHA:49154,TLS1_CK_ECDH_ECDSA_WITH_DES_192_CBC3_SHA:49155,TLS1_CK_ECDH_ECDSA_WITH_AES_128_CBC_SHA:49156,TLS1_CK_ECDH_ECDSA_WITH_AES_256_CBC_SHA:49157,TLS1_CK_ECDHE_ECDSA_WITH_NULL_SHA:49158,TLS1_CK_ECDHE_ECDSA_WITH_RC4_128_SHA:49159,TLS1_CK_ECDHE_ECDSA_WITH_DES_192_CBC3_SHA:49160,TLS1_CK_ECDHE_ECDSA_WITH_AES_128_CBC_SHA:49161,TLS1_CK_ECDHE_ECDSA_WITH_AES_256_CBC_SHA:49162,TLS1_CK_ECDH_RSA_WITH_NULL_SHA:49163,TLS1_CK_ECDH_RSA_WITH_RC4_128_SHA:49164,TLS1_CK_ECDH_RSA_WITH_DES_192_CBC3_SHA:49165,TLS1_CK_ECDH_RSA_WITH_AES_128_CBC_SHA:49166,TLS1_CK_ECDH_RSA_WITH_AES_256_CBC_SHA:49167,TLS1_CK_ECDHE_RSA_WITH_NULL_SHA:49168,TLS1_CK_ECDHE_RSA_WITH_RC4_128_SHA:49169,TLS1_CK_ECDHE_RSA_WITH_DES_192_CBC3_SHA:49170,TLS1_CK_ECDHE_RSA_WITH_AES_128_CBC_SHA:49171,TLS1_CK_ECDHE_RSA_WITH_AES_256_CBC_SHA:49172,TLS1_CK_ECDH_anon_WITH_NULL_SHA:49173,TLS1_CK_ECDH_anon_WITH_RC4_128_SHA:49174,TLS1_CK_ECDH_anon_WITH_DES_192_CBC3_SHA:49175,TLS1_CK_ECDH_anon_WITH_AES_128_CBC_SHA:49176,TLS1_CK_ECDH_anon_WITH_AES_256_CBC_SHA:49177,TLS1_CK_SRP_SHA_WITH_3DES_EDE_CBC_SHA:49178,TLS1_CK_SRP_SHA_RSA_WITH_3DES_EDE_CBC_SHA:49179,TLS1_CK_SRP_SHA_DSS_WITH_3DES_EDE_CBC_SHA:49180,TLS1_CK_SRP_SHA_WITH_AES_128_CBC_SHA:49181,TLS1_CK_SRP_SHA_RSA_WITH_AES_128_CBC_SHA:49182,TLS1_CK_SRP_SHA_DSS_WITH_AES_128_CBC_SHA:49183,TLS1_CK_SRP_SHA_WITH_AES_256_CBC_SHA:49184,TLS1_CK_SRP_SHA_RSA_WITH_AES_256_CBC_SHA:49185,TLS1_CK_SRP_SHA_DSS_WITH_AES_256_CBC_SHA:49186,TLS1_CK_ECDHE_ECDSA_WITH_AES_128_SHA256:49187,TLS1_CK_ECDHE_ECDSA_WITH_AES_256_SHA384:49188,TLS1_CK_ECDH_ECDSA_WITH_AES_128_SHA256:49189,TLS1_CK_ECDH_ECDSA_WITH_AES_256_SHA384:49190,TLS1_CK_ECDHE_RSA_WITH_AES_128_SHA256:49191,TLS1_CK_ECDHE_RSA_WITH_AES_256_SHA384:49192,TLS1_CK_ECDH_RSA_WITH_AES_128_SHA256:49193,TLS1_CK_ECDH_RSA_WITH_AES_256_SHA384:49194,TLS1_CK_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256:49195,TLS1_CK_ECDHE_ECDSA_WITH_AES_256_GCM_SHA384:49196,TLS1_CK_ECDH_ECDSA_WITH_AES_128_GCM_SHA256:49197,TLS1_CK_ECDH_ECDSA_WITH_AES_256_GCM_SHA384:49198,TLS1_CK_ECDHE_RSA_WITH_AES_128_GCM_SHA256:49199,TLS1_CK_ECDHE_RSA_WITH_AES_256_GCM_SHA384:49200,TLS1_CK_ECDH_RSA_WITH_AES_128_GCM_SHA256:49201,TLS1_CK_ECDH_RSA_WITH_AES_256_GCM_SHA384:49202,TLS1_CK_ECDHE_PSK_WITH_RC4_128_SHA:49203,TLS1_CK_ECDHE_PSK_WITH_3DES_EDE_CBC_SHA:49204,TLS1_CK_ECDHE_PSK_WITH_AES_128_CBC_SHA:49205,TLS1_CK_ECDHE_PSK_WITH_AES_256_CBC_SHA:49206,TLS1_CK_ECDHE_PSK_WITH_AES_128_CBC_SHA256:49207,TLS1_CK_ECDHE_PSK_WITH_AES_256_CBC_SHA384:49208,TLS1_CK_ECDHE_PSK_WITH_NULL_SHA:49209,TLS1_CK_ECDHE_PSK_WITH_NULL_SHA256:49210,TLS1_CK_ECDHE_PSK_WITH_NULL_SHA384:49211,TLS1_CK_ECDHE_ECDSA_WITH_CAMELLIA_128_CBC_SHA256:49266,TLS1_CK_ECDHE_ECDSA_WITH_CAMELLIA_256_CBC_SHA384:49267,TLS1_CK_ECDH_ECDSA_WITH_CAMELLIA_128_CBC_SHA256:49268,TLS1_CK_ECDH_ECDSA_WITH_CAMELLIA_256_CBC_SHA384:49269,TLS1_CK_ECDHE_RSA_WITH_CAMELLIA_128_CBC_SHA256:49270,TLS1_CK_ECDHE_RSA_WITH_CAMELLIA_256_CBC_SHA384:49271,TLS1_CK_ECDH_RSA_WITH_CAMELLIA_128_CBC_SHA256:49272,TLS1_CK_ECDH_RSA_WITH_CAMELLIA_256_CBC_SHA384:49273,TLS1_CK_PSK_WITH_CAMELLIA_128_CBC_SHA256:49300,TLS1_CK_PSK_WITH_CAMELLIA_256_CBC_SHA384:49301,TLS1_CK_DHE_PSK_WITH_CAMELLIA_128_CBC_SHA256:49302,TLS1_CK_DHE_PSK_WITH_CAMELLIA_256_CBC_SHA384:49303,TLS1_CK_RSA_PSK_WITH_CAMELLIA_128_CBC_SHA256:49304,TLS1_CK_RSA_PSK_WITH_CAMELLIA_256_CBC_SHA384:49305,TLS1_CK_ECDHE_PSK_WITH_CAMELLIA_128_CBC_SHA256:49306,TLS1_CK_ECDHE_PSK_WITH_CAMELLIA_256_CBC_SHA384:49307,TLS1_CK_ECDHE_RSA_WITH_CHACHA20_POLY1305:52392,TLS1_CK_ECDHE_ECDSA_WITH_CHACHA20_POLY1305:52393,TLS1_CK_DHE_RSA_WITH_CHACHA20_POLY1305:52394,TLS1_CK_PSK_WITH_CHACHA20_POLY1305:52395,TLS1_CK_ECDHE_PSK_WITH_CHACHA20_POLY1305:52396,TLS1_CK_DHE_PSK_WITH_CHACHA20_POLY1305:52397,TLS1_CK_RSA_PSK_WITH_CHACHA20_POLY1305:52398},oe=I(Ke),De={secp256r1:23,secp384r1:24,secp521r1:25,x25519:29,x448:30},_e=I(De);var at=class{static decodeFromClient(e){let t=new b(e.buffer);t.readUint16();let r=[];for(;!t.isFinished();){let e=t.readUint16();e in _e&&r.push(_e[e])}return r}static encodeForClient(e){let t=new G(6);return t.writeUint16(k.supported_groups),t.writeUint16(2),t.writeUint16(De[e]),t.uint8Array}};const ee={anonymous:0,rsa:1,dsa:2,ecdsa:3},ce=I(ee),te={none:0,md5:1,sha1:2,sha224:3,sha256:4,sha384:5,sha512:6},Se=I(te);var ot=class{static decodeFromClient(e){let t=new b(e.buffer);t.readUint16();let r=[];for(;!t.isFinished();){let e=t.readUint8(),i=t.readUint8();if(ce[i]){if(!Se[e]){T$1.warn(`Unknown hash algorithm: ${e}`);continue}r.push({algorithm:ce[i],hash:Se[e]})}}return r}static encodeforClient(e,t){let r=new G(6);return r.writeUint16(k.signature_algorithms),r.writeUint16(2),r.writeUint8(te[e]),r.writeUint8(ee[t]),r.uint8Array}};const le={server_name:me,signature_algorithms:ot,supported_groups:at,ec_point_formats:ge,renegotiation_info:Ie};function _t(e){let t=new b(e.buffer),r=[];for(;!t.isFinished();){let i=t.offset,a=t.readUint16(),s=st[a],C=t.readUint16(),L=t.readUint8Array(C);if(!(s in le))continue;let $=le[s];r.push({type:s,data:$.decodeFromClient(L),raw:e.slice(i,i+4+C)})}return r}async function X(e,t,r,i){let a=V$1([t,r]),s=await crypto.subtle.importKey(`raw`,e,{name:`HMAC`,hash:{name:`SHA-256`}},!1,[`sign`]),C=a,L=[];for(;V$1(L).byteLength<i;){C=await he(s,C);let e=await he(s,V$1([C,a]));L.push(e)}return V$1(L).slice(0,i)}async function he(e,t){return await crypto.subtle.sign({name:`HMAC`,hash:`SHA-256`},e,t)}const ct={Null:0},We={Warning:1,Fatal:2},Pe=I(We),be={CloseNotify:0,UnexpectedMessage:10,BadRecordMac:20,DecryptionFailed:21,RecordOverflow:22,DecompressionFailure:30,HandshakeFailure:40,NoCertificate:41,BadCertificate:42,UnsupportedCertificate:43,CertificateRevoked:44,CertificateExpired:45,CertificateUnknown:46,IllegalParameter:47,UnknownCa:48,AccessDenied:49,DecodeError:50,DecryptError:51,ExportRestriction:60,ProtocolVersion:70,InsufficientSecurity:71,InternalError:80,UserCanceled:90,NoRenegotiation:100,UnsupportedExtension:110},Re=I(be),d={ChangeCipherSpec:20,Alert:21,Handshake:22,ApplicationData:23},y={HelloRequest:0,ClientHello:1,ServerHello:2,Certificate:11,ServerKeyExchange:12,ServerHelloDone:14,ClientKeyExchange:16,Finished:20},St={NamedCurve:3},lt={secp256r1:23};var Z=class extends Error{};const j=new Uint8Array([3,3]),ht=crypto.subtle.generateKey({name:`ECDH`,namedCurve:`P-256`},!0,[`deriveKey`,`deriveBits`]);var ut=class{constructor(){this.receivedRecordSequenceNumber=0,this.sentRecordSequenceNumber=0,this.closed=!1,this.receivedBytesBuffer=/* @__PURE__ */ new Uint8Array,this.receivedTLSRecords=[],this.partialTLSMessages={},this.handshakeMessages=[],this.MAX_CHUNK_SIZE=16384,this.clientEnd={upstream:new TransformStream,downstream:new TransformStream},this.clientDownstreamWriter=this.clientEnd.downstream.writable.getWriter(),this.clientUpstreamReader=this.clientEnd.upstream.readable.getReader(),this.serverEnd={upstream:new TransformStream,downstream:Ct(this.MAX_CHUNK_SIZE)},this.serverUpstreamWriter=this.serverEnd.upstream.writable.getWriter();let e=this;this.serverEnd.downstream.readable.pipeTo(new WritableStream({async write(t){await e.writeTLSRecord(d.ApplicationData,t)},async abort(t){e.clientDownstreamWriter.releaseLock(),e.clientEnd.downstream.writable.abort(t),e.close()},close(){e.close()}})).catch(()=>{})}async close(){if(!this.closed){this.closed=!0;try{await this.clientDownstreamWriter.close()}catch{}try{await this.clientUpstreamReader.cancel()}catch{}try{await this.serverUpstreamWriter.close()}catch{}try{await this.clientEnd.upstream.readable.cancel()}catch{}try{await this.clientEnd.downstream.writable.close()}catch{}}}async TLSHandshake(e,t){let r=await this.readNextHandshakeMessage(y.ClientHello);if(!r.body.cipher_suites.length)throw Error(`Client did not propose any supported cipher suites.`);let i=crypto.getRandomValues(/* @__PURE__ */ new Uint8Array(32));await this.writeTLSRecord(d.Handshake,B.serverHello(r.body,i,ct.Null)),await this.writeTLSRecord(d.Handshake,B.certificate(t));let a=await ht,s=r.body.random,C=await B.ECDHEServerKeyExchange(s,i,a,e);await this.writeTLSRecord(d.Handshake,C),await this.writeTLSRecord(d.Handshake,B.serverHelloDone());let L=await this.readNextHandshakeMessage(y.ClientKeyExchange);await this.readNextMessage(d.ChangeCipherSpec),this.sessionKeys=await this.deriveSessionKeys({clientRandom:s,serverRandom:i,serverPrivateKey:a.privateKey,clientPublicKey:await crypto.subtle.importKey(`raw`,L.body.exchange_keys,{name:`ECDH`,namedCurve:`P-256`},!1,[])}),await this.readNextHandshakeMessage(y.Finished),await this.writeTLSRecord(d.ChangeCipherSpec,B.changeCipherSpec()),await this.writeTLSRecord(d.Handshake,await B.createFinishedMessage(this.handshakeMessages,this.sessionKeys.masterSecret)),this.handshakeMessages=[],this.pollForClientMessages()}async deriveSessionKeys({clientRandom:e,serverRandom:t,serverPrivateKey:r,clientPublicKey:i}){let a=await crypto.subtle.deriveBits({name:`ECDH`,public:i},r,256),s=new Uint8Array(await X(a,new TextEncoder().encode(`master secret`),D$3([e,t]),48)),C=new b(await X(s,new TextEncoder().encode(`key expansion`),D$3([t,e]),40)),L=C.readUint8Array(16),$=C.readUint8Array(16),ue=C.readUint8Array(4),de=C.readUint8Array(4);return{masterSecret:s,clientWriteKey:await crypto.subtle.importKey(`raw`,L,{name:`AES-GCM`},!1,[`encrypt`,`decrypt`]),serverWriteKey:await crypto.subtle.importKey(`raw`,$,{name:`AES-GCM`},!1,[`encrypt`,`decrypt`]),clientIV:ue,serverIV:de}}async readNextHandshakeMessage(e){let t=await this.readNextMessage(d.Handshake);if(t.msg_type!==e)throw Error(`Expected ${e} message`);return t}async readNextMessage(e){let t,r=!1;do t=await this.readNextTLSRecord(e),r=await this.accumulateUntilMessageIsComplete(t);while(r===!1);let i=m.TLSMessage(t.type,r);return t.type===d.Handshake&&this.handshakeMessages.push(t.fragment),i}async readNextTLSRecord(e){for(;;){for(let t=0;t<this.receivedTLSRecords.length;t++){let r=this.receivedTLSRecords[t];if(r.type===e)return this.receivedTLSRecords.splice(t,1),r}let t=await this.pollBytes(5),r=t[3]<<8|t[4],i=t[0],a=await this.pollBytes(r),s={type:i,version:{major:t[1],minor:t[2]},length:r,fragment:this.sessionKeys&&i!==d.ChangeCipherSpec?await this.decryptData(i,a):a};if(s.type===d.Alert){let e=s.fragment[0],t=s.fragment[1],r=Pe[e],i=Re[t];throw e===We.Warning&&t===be.CloseNotify?new Z(`TLS connection closed by peer (CloseNotify)`):/* @__PURE__ */ Error(`TLS alert received: ${r} ${i}`)}this.receivedTLSRecords.push(s)}}async pollBytes(e){for(;this.receivedBytesBuffer.length<e;){let{value:t,done:r}=await this.clientUpstreamReader.read();if(r)throw await this.close(),new Z(`TLS connection closed`);if(this.receivedBytesBuffer=D$3([this.receivedBytesBuffer,t]),this.receivedBytesBuffer.length>=e)break;await new Promise(e=>setTimeout(e,100))}let t=this.receivedBytesBuffer.slice(0,e);return this.receivedBytesBuffer=this.receivedBytesBuffer.slice(e),t}async pollForClientMessages(){try{for(;;){let e=await this.readNextMessage(d.ApplicationData);this.serverUpstreamWriter.write(e.body)}}catch(e){if(e instanceof Z)return;throw e}}async decryptData(e,t){let r=this.sessionKeys.clientIV,i=t.slice(0,8),a=new Uint8Array([...r,...i]),s=await crypto.subtle.decrypt({name:`AES-GCM`,iv:a,additionalData:new Uint8Array([...ie(this.receivedRecordSequenceNumber),e,...j,...U(t.length-8-16)]),tagLength:128},this.sessionKeys.clientWriteKey,t.slice(8));return++this.receivedRecordSequenceNumber,new Uint8Array(s)}async accumulateUntilMessageIsComplete(e){this.partialTLSMessages[e.type]=D$3([this.partialTLSMessages[e.type]||/* @__PURE__ */ new Uint8Array,e.fragment]);let t=this.partialTLSMessages[e.type];switch(e.type){case d.Handshake:{if(t.length<4)return!1;let e=t[1]<<8|t[2];if(t.length<3+e)return!1;break}case d.Alert:if(t.length<2)return!1;break;case d.ChangeCipherSpec:case d.ApplicationData:break;default:throw Error(`TLS: Unsupported record type ${e.type}`)}return delete this.partialTLSMessages[e.type],t}async writeTLSRecord(e,t){e===d.Handshake&&this.handshakeMessages.push(t),this.sessionKeys&&e!==d.ChangeCipherSpec&&(t=await this.encryptData(e,t));let r=j,i=t.length,a=/* @__PURE__ */ new Uint8Array(5);a[0]=e,a[1]=r[0],a[2]=r[1],a[3]=i>>8&255,a[4]=i&255;let s=D$3([a,t]);this.clientDownstreamWriter.write(s)}async encryptData(e,t){let r=this.sessionKeys.serverIV,i=crypto.getRandomValues(/* @__PURE__ */ new Uint8Array(8)),a=new Uint8Array([...r,...i]),s=new Uint8Array([...ie(this.sentRecordSequenceNumber),e,...j,...U(t.length)]),C=await crypto.subtle.encrypt({name:`AES-GCM`,iv:a,additionalData:s,tagLength:128},this.sessionKeys.serverWriteKey,t);return++this.sentRecordSequenceNumber,D$3([i,new Uint8Array(C)])}},m=class e{static TLSMessage(t,r){switch(t){case d.Handshake:return e.clientHandshake(r);case d.Alert:return e.alert(r);case d.ChangeCipherSpec:return e.changeCipherSpec();case d.ApplicationData:return e.applicationData(r);default:throw Error(`TLS: Unsupported TLS record type ${t}`)}}static parseCipherSuites(e){let t=new b(e);t.readUint16();let r=[];for(;!t.isFinished();){let e=t.readUint16();e in oe&&r.push(oe[e])}return r}static applicationData(e){return{type:d.ApplicationData,body:e}}static changeCipherSpec(){return{type:d.ChangeCipherSpec,body:/* @__PURE__ */ new Uint8Array}}static alert(e){return{type:d.Alert,level:Pe[e[0]],description:Re[e[1]]}}static clientHandshake(t){let r=t[0],i=t[1]<<16|t[2]<<8|t[3],a=t.slice(4),s;switch(r){case y.HelloRequest:s=e.clientHelloRequestPayload();break;case y.ClientHello:s=e.clientHelloPayload(a);break;case y.ClientKeyExchange:s=e.clientKeyExchangePayload(a);break;case y.Finished:s=e.clientFinishedPayload(a);break;default:throw Error(`Invalid handshake type ${r}`)}return{type:d.Handshake,msg_type:r,length:i,body:s}}static clientHelloRequestPayload(){return{}}static clientHelloPayload(t){let r=new b(t.buffer),i={client_version:r.readUint8Array(2),random:r.readUint8Array(32)},a=r.readUint8();i.session_id=r.readUint8Array(a);let s=r.readUint16();i.cipher_suites=e.parseCipherSuites(r.readUint8Array(s).buffer);let C=r.readUint8();i.compression_methods=r.readUint8Array(C);let L=r.readUint16();return i.extensions=_t(r.readUint8Array(L)),i}static clientKeyExchangePayload(e){return{exchange_keys:e.slice(1,e.length)}}static clientFinishedPayload(e){return{verify_data:e}}};function Ct(e){return new TransformStream({transform(t,r){for(;t.length>0;)r.enqueue(t.slice(0,e)),t=t.slice(e)}})}var B=class{static certificate(e){let t=[];for(let r of e)t.push(P(r.byteLength)),t.push(new Uint8Array(r));let r=D$3(t),i=new Uint8Array([...P(r.byteLength),...r]);return new Uint8Array([y.Certificate,...P(i.length),...i])}static async ECDHEServerKeyExchange(e,t,r,i){let a=new Uint8Array(await crypto.subtle.exportKey(`raw`,r.publicKey)),s=new Uint8Array([St.NamedCurve,...U(lt.secp256r1),a.byteLength,...a]),C=await crypto.subtle.sign({name:`RSASSA-PKCS1-v1_5`,hash:`SHA-256`},i,new Uint8Array([...e,...t,...s])),L=new Uint8Array(C),$=new Uint8Array([te.sha256,ee.rsa]),ue=new Uint8Array([...s,...$,...U(L.length),...L]);return new Uint8Array([y.ServerKeyExchange,...P(ue.length),...ue])}static serverHello(e,t,r){let i=D$3(e.extensions.map(e=>{switch(e.type){case`server_name`:return me.encodeForClient();case`ec_point_formats`:return ge.encodeForClient(`uncompressed`);case`renegotiation_info`:return Ie.encodeForClient()}}).filter(e=>e!==void 0)),a=/* @__PURE__ */ new Uint8Array,s=new Uint8Array([...j,...t,a.length,...a,...U(Ke.TLS1_CK_ECDHE_RSA_WITH_AES_128_GCM_SHA256),r,...U(i.length),...i]);return new Uint8Array([y.ServerHello,...P(s.length),...s])}static serverHelloDone(){return new Uint8Array([y.ServerHelloDone,...P(0)])}static async createFinishedMessage(e,t){let r=await crypto.subtle.digest(`SHA-256`,D$3(e)),i=new Uint8Array(await X(t,new TextEncoder().encode(`server finished`),r,12));return new Uint8Array([y.Finished,...P(i.length),...i])}static changeCipherSpec(){return new Uint8Array([1])}};function At(e,t){return dt.generateCertificate(e,t)}var dt=class{static async generateCertificate(e,t){let r=await crypto.subtle.generateKey({name:`RSASSA-PKCS1-v1_5`,hash:`SHA-256`,modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},!0,[`sign`,`verify`]),i=await this.signingRequest(e,r.publicKey);return{keyPair:r,certificate:await this.sign(i,t?.privateKey??r.privateKey),tbsCertificate:i,tbsDescription:e}}static async sign(e,t){let r=await crypto.subtle.sign({name:`RSASSA-PKCS1-v1_5`,hash:`SHA-256`},t,e.buffer);return S.sequence([new Uint8Array(e.buffer),this.signatureAlgorithm(`sha256WithRSAEncryption`),S.bitString(new Uint8Array(r))])}static async signingRequest(e,t){let r=[];return e.keyUsage&&r.push(this.keyUsage(e.keyUsage)),e.extKeyUsage&&r.push(this.extKeyUsage(e.extKeyUsage)),e.subjectAltNames&&r.push(this.subjectAltName(e.subjectAltNames)),e.nsCertType&&r.push(this.nsCertType(e.nsCertType)),e.basicConstraints&&r.push(this.basicConstraints(e.basicConstraints)),S.sequence([this.version(e.version),this.serialNumber(e.serialNumber),this.signatureAlgorithm(e.signatureAlgorithm),this.distinguishedName(e.issuer??e.subject),this.validity(e.validity),this.distinguishedName(e.subject),await this.subjectPublicKeyInfo(t),this.extensions(r)])}static version(e=2){return S.ASN1(160,S.integer(new Uint8Array([e])))}static serialNumber(e=crypto.getRandomValues(/* @__PURE__ */ new Uint8Array(4))){return S.integer(e)}static signatureAlgorithm(e=`sha256WithRSAEncryption`){return S.sequence([S.objectIdentifier(D(e)),S.null()])}static async subjectPublicKeyInfo(e){return new Uint8Array(await crypto.subtle.exportKey(`spki`,e))}static extensions(e){return S.ASN1(163,S.sequence(e))}static distinguishedName(e){let t=[];for(let[r,i]of Object.entries(e)){let e=[S.objectIdentifier(D(r))];switch(r){case`countryName`:e.push(S.printableString(i));break;default:e.push(S.utf8String(i))}t.push(S.set([S.sequence(e)]))}return S.sequence(t)}static validity(e){return S.sequence([S.ASN1(p.UTCTime,new TextEncoder().encode(Ce(e?.notBefore??/* @__PURE__ */ new Date))),S.ASN1(p.UTCTime,new TextEncoder().encode(Ce(e?.notAfter??ft(/* @__PURE__ */ new Date,10))))])}static basicConstraints({ca:e=!0,pathLenConstraint:t=void 0}){let r=[S.boolean(e)];return t!==void 0&&r.push(S.integer(new Uint8Array([t]))),S.sequence([S.objectIdentifier(D(`basicConstraints`)),S.octetString(S.sequence(r))])}static keyUsage(e){let t=new Uint8Array([0]);return e!=null&&e.digitalSignature&&(t[0]|=1),e!=null&&e.nonRepudiation&&(t[0]|=2),e!=null&&e.keyEncipherment&&(t[0]|=4),e!=null&&e.dataEncipherment&&(t[0]|=8),e!=null&&e.keyAgreement&&(t[0]|=16),e!=null&&e.keyCertSign&&(t[0]|=32),e!=null&&e.cRLSign&&(t[0]|=64),e!=null&&e.encipherOnly&&(t[0]|=128),e!=null&&e.decipherOnly&&(t[0]|=64),S.sequence([S.objectIdentifier(D(`keyUsage`)),S.boolean(!0),S.octetString(S.bitString(t))])}static extKeyUsage(e={}){return S.sequence([S.objectIdentifier(D(`extKeyUsage`)),S.boolean(!0),S.octetString(S.sequence(Object.entries(e).map(([e,t])=>t?S.objectIdentifier(D(e)):S.null())))])}static nsCertType(e){let t=new Uint8Array([0]);return e.client&&(t[0]|=1),e.server&&(t[0]|=2),e.email&&(t[0]|=4),e.objsign&&(t[0]|=8),e.sslCA&&(t[0]|=16),e.emailCA&&(t[0]|=32),e.objCA&&(t[0]|=64),S.sequence([S.objectIdentifier(D(`nsCertType`)),S.octetString(t)])}static subjectAltName(e){var t,r;let i=e.dnsNames?.map(e=>{let t=S.ia5String(e);return S.contextSpecific(2,t)})||[],a=e.ipAddresses?.map(e=>{let t=S.ia5String(e);return S.contextSpecific(7,t)})||[],s=S.octetString(S.sequence([...i,...a]));return S.sequence([S.objectIdentifier(D(`subjectAltName`)),S.boolean(!0),s])}};const Ht={"1.2.840.113549.1.1.1":`rsaEncryption`,"1.2.840.113549.1.1.4":`md5WithRSAEncryption`,"1.2.840.113549.1.1.5":`sha1WithRSAEncryption`,"1.2.840.113549.1.1.7":`RSAES-OAEP`,"1.2.840.113549.1.1.8":`mgf1`,"1.2.840.113549.1.1.9":`pSpecified`,"1.2.840.113549.1.1.10":`RSASSA-PSS`,"1.2.840.113549.1.1.11":`sha256WithRSAEncryption`,"1.2.840.113549.1.1.12":`sha384WithRSAEncryption`,"1.2.840.113549.1.1.13":`sha512WithRSAEncryption`,"1.3.101.112":`EdDSA25519`,"1.2.840.10040.4.3":`dsa-with-sha1`,"1.3.14.3.2.7":`desCBC`,"1.3.14.3.2.26":`sha1`,"1.3.14.3.2.29":`sha1WithRSASignature`,"2.16.840.1.101.3.4.2.1":`sha256`,"2.16.840.1.101.3.4.2.2":`sha384`,"2.16.840.1.101.3.4.2.3":`sha512`,"2.16.840.1.101.3.4.2.4":`sha224`,"2.16.840.1.101.3.4.2.5":`sha512-224`,"2.16.840.1.101.3.4.2.6":`sha512-256`,"1.2.840.113549.2.2":`md2`,"1.2.840.113549.2.5":`md5`,"1.2.840.113549.1.7.1":`data`,"1.2.840.113549.1.7.2":`signedData`,"1.2.840.113549.1.7.3":`envelopedData`,"1.2.840.113549.1.7.4":`signedAndEnvelopedData`,"1.2.840.113549.1.7.5":`digestedData`,"1.2.840.113549.1.7.6":`encryptedData`,"1.2.840.113549.1.9.1":`emailAddress`,"1.2.840.113549.1.9.2":`unstructuredName`,"1.2.840.113549.1.9.3":`contentType`,"1.2.840.113549.1.9.4":`messageDigest`,"1.2.840.113549.1.9.5":`signingTime`,"1.2.840.113549.1.9.6":`counterSignature`,"1.2.840.113549.1.9.7":`challengePassword`,"1.2.840.113549.1.9.8":`unstructuredAddress`,"1.2.840.113549.1.9.14":`extensionRequest`,"1.2.840.113549.1.9.20":`friendlyName`,"1.2.840.113549.1.9.21":`localKeyId`,"1.2.840.113549.1.9.22.1":`x509Certificate`,"1.2.840.113549.1.12.10.1.1":`keyBag`,"1.2.840.113549.1.12.10.1.2":`pkcs8ShroudedKeyBag`,"1.2.840.113549.1.12.10.1.3":`certBag`,"1.2.840.113549.1.12.10.1.4":`crlBag`,"1.2.840.113549.1.12.10.1.5":`secretBag`,"1.2.840.113549.1.12.10.1.6":`safeContentsBag`,"1.2.840.113549.1.5.13":`pkcs5PBES2`,"1.2.840.113549.1.5.12":`pkcs5PBKDF2`,"1.2.840.113549.1.12.1.1":`pbeWithSHAAnd128BitRC4`,"1.2.840.113549.1.12.1.2":`pbeWithSHAAnd40BitRC4`,"1.2.840.113549.1.12.1.3":`pbeWithSHAAnd3-KeyTripleDES-CBC`,"1.2.840.113549.1.12.1.4":`pbeWithSHAAnd2-KeyTripleDES-CBC`,"1.2.840.113549.1.12.1.5":`pbeWithSHAAnd128BitRC2-CBC`,"1.2.840.113549.1.12.1.6":`pbewithSHAAnd40BitRC2-CBC`,"1.2.840.113549.2.7":`hmacWithSHA1`,"1.2.840.113549.2.8":`hmacWithSHA224`,"1.2.840.113549.2.9":`hmacWithSHA256`,"1.2.840.113549.2.10":`hmacWithSHA384`,"1.2.840.113549.2.11":`hmacWithSHA512`,"1.2.840.113549.3.7":`des-EDE3-CBC`,"2.16.840.1.101.3.4.1.2":`aes128-CBC`,"2.16.840.1.101.3.4.1.22":`aes192-CBC`,"2.16.840.1.101.3.4.1.42":`aes256-CBC`,"2.5.4.3":`commonName`,"2.5.4.4":`surname`,"2.5.4.5":`serialNumber`,"2.5.4.6":`countryName`,"2.5.4.7":`localityName`,"2.5.4.8":`stateOrProvinceName`,"2.5.4.9":`streetAddress`,"2.5.4.10":`organizationName`,"2.5.4.11":`organizationalUnitName`,"2.5.4.12":`title`,"2.5.4.13":`description`,"2.5.4.15":`businessCategory`,"2.5.4.17":`postalCode`,"2.5.4.42":`givenName`,"1.3.6.1.4.1.311.60.2.1.2":`jurisdictionOfIncorporationStateOrProvinceName`,"1.3.6.1.4.1.311.60.2.1.3":`jurisdictionOfIncorporationCountryName`,"2.16.840.1.113730.1.1":`nsCertType`,"2.16.840.1.113730.1.13":`nsComment`,"2.5.29.14":`subjectKeyIdentifier`,"2.5.29.15":`keyUsage`,"2.5.29.17":`subjectAltName`,"2.5.29.18":`issuerAltName`,"2.5.29.19":`basicConstraints`,"2.5.29.31":`cRLDistributionPoints`,"2.5.29.32":`certificatePolicies`,"2.5.29.35":`authorityKeyIdentifier`,"2.5.29.37":`extKeyUsage`,"1.3.6.1.4.1.11129.2.4.2":`timestampList`,"1.3.6.1.5.5.7.1.1":`authorityInfoAccess`,"1.3.6.1.5.5.7.3.1":`serverAuth`,"1.3.6.1.5.5.7.3.2":`clientAuth`,"1.3.6.1.5.5.7.3.3":`codeSigning`,"1.3.6.1.5.5.7.3.4":`emailProtection`,"1.3.6.1.5.5.7.3.8":`timeStamping`};function D(e){for(let[t,r]of Object.entries(Ht))if(r===e)return t;throw Error(`OID not found for name: ${e}`)}const p={Boolean:1,Integer:2,BitString:3,OctetString:4,Null:5,OID:6,Utf8String:12,Sequence:48,Set:49,PrintableString:19,IA5String:22,UTCTime:23};var S=class e{static length_(e){if(e<128)return new Uint8Array([e]);{let t=e,r=[];for(;t>0;)r.unshift(t&255),t>>=8;let i=r.length,a=new Uint8Array(1+i);a[0]=128|i;for(let e=0;e<i;e++)a[e+1]=r[e];return a}}static ASN1(t,r){let i=e.length_(r.length),a=new Uint8Array(1+i.length+r.length);return a[0]=t,a.set(i,1),a.set(r,1+i.length),a}static integer(t){let r=0;for(;r<t.length-1&&t[r]===0&&t[r+1]<128;)r++;if(r>0&&(t=t.subarray(r)),t[0]>127){let e=new Uint8Array(t.length+1);e[0]=0,e.set(t,1),t=e}return e.ASN1(p.Integer,t)}static bitString(t){let r=new Uint8Array([0]),i=new Uint8Array(r.length+t.length);return i.set(r),i.set(t,r.length),e.ASN1(p.BitString,i)}static octetString(t){return e.ASN1(p.OctetString,t)}static null(){return e.ASN1(p.Null,/* @__PURE__ */ new Uint8Array)}static objectIdentifier(t){let r=t.split(`.`).map(Number),i=[r[0]*40+r[1]];for(let e=2;e<r.length;e++){let t=r[e],a=[];do a.unshift(t&127),t>>=7;while(t>0);for(let e=0;e<a.length-1;e++)a[e]|=128;i.push(...a)}return e.ASN1(p.OID,new Uint8Array(i))}static utf8String(t){let r=new TextEncoder().encode(t);return e.ASN1(p.Utf8String,r)}static printableString(t){let r=new TextEncoder().encode(t);return e.ASN1(p.PrintableString,r)}static sequence(t){return e.ASN1(p.Sequence,D$3(t))}static set(t){return e.ASN1(p.Set,D$3(t))}static ia5String(t){let r=new TextEncoder().encode(t);return e.ASN1(p.IA5String,r)}static contextSpecific(t,r,i=!1){let a=(i?160:128)|t;return e.ASN1(a,r)}static boolean(t){return e.ASN1(p.Boolean,new Uint8Array([t?255:0]))}};function Ce(e){return`${e.getUTCFullYear().toString().substr(2)}${F(e.getUTCMonth()+1)}${F(e.getUTCDate())}${F(e.getUTCHours())}${F(e.getUTCMinutes())}${F(e.getUTCSeconds())}Z`}function F(e){return e.toString().padStart(2,`0`)}function ft(e,t){let r=new Date(e);return r.setUTCFullYear(r.getUTCFullYear()+t),r}var Et=class extends TransformStream{constructor(){let e=/* @__PURE__ */ new Uint8Array,t=`SCAN_CHUNK_SIZE`,r=0;super({transform(i,a){for(e=D$3([e,i]);e.length>0;)if(t===`SCAN_CHUNK_SIZE`){if(e.length<3)return;let i=0;for(;i<e.length;){let t=e[i];if(!(t>=48&&t<=57||t>=97&&t<=102||t>=65&&t<=70))break;i++}if(i===0)throw Error(`Invalid chunk size format`);if(e.length<i+2)return;if(e[i]!==13||e[i+1]!==10)throw Error(`Invalid chunk size format. Expected CRLF after chunk size`);let s=new TextDecoder().decode(e.slice(0,i)),C=parseInt(s,16);if(e=e.slice(i+2),C===0){t=`SCAN_FINAL_CHUNK`,a.terminate();return}r=C,t=`SCAN_CHUNK_DATA`}else if(t===`SCAN_CHUNK_DATA`){let i=Math.min(r,e.length),s=e.slice(0,i);e=e.slice(i),r-=i,a.enqueue(s),r===0&&(t=`SCAN_CHUNK_TRAILER`)}else if(t===`SCAN_CHUNK_TRAILER`){if(e.length<2)return;if(e[0]!==13||e[1]!==10)throw Error(`Invalid chunk trailer format. Expected CRLF after chunk data`);e=e.slice(2),t=`SCAN_CHUNK_SIZE`}}})}};const Tt=(e,t)=>({...e,websocket:{url:(e,t,r)=>`ws://playground.internal/?${new URLSearchParams({host:t,port:r}).toString()}`,subprotocol:`binary`,decorator:()=>class extends wt{constructor(e,r){super(e,r,{CAroot:t.CAroot,corsProxyUrl:t.corsProxyUrl})}}}});var wt=class{constructor(e,t,{CAroot:r,corsProxyUrl:i,outputType:a=`messages`}={}){this.CONNECTING=0,this.OPEN=1,this.CLOSING=2,this.CLOSED=3,this.readyState=this.CONNECTING,this.binaryType=`blob`,this.bufferedAmount=0,this.extensions=``,this.protocol=`ws`,this.host=``,this.port=0,this.listeners=/* @__PURE__ */ new Map,this.clientUpstream=new TransformStream,this.clientUpstreamWriter=this.clientUpstream.writable.getWriter(),this.clientDownstream=new TransformStream,this.fetchInitiated=!1,this.bufferedBytesFromClient=/* @__PURE__ */ new Uint8Array,this.url=e,this.options=t;let s=new URL(e);this.host=s.searchParams.get(`host`),this.port=parseInt(s.searchParams.get(`port`),10),this.binaryType=`arraybuffer`,this.corsProxyUrl=i,this.CAroot=r,a===`messages`&&this.clientDownstream.readable.pipeTo(new WritableStream({write:e=>{this.emit(`message`,{data:e})},abort:()=>{this.emit(`error`,/* @__PURE__ */ Error(`ECONNREFUSED`)),this.close()},close:()=>{this.close()}})).catch(()=>{}),this.readyState=this.OPEN,this.emit(`open`)}on(e,t){this.addEventListener(e,t)}once(e,t){let r=i=>{t(i),this.removeEventListener(e,r)};this.addEventListener(e,r)}addEventListener(e,t){this.listeners.has(e)||this.listeners.set(e,/* @__PURE__ */ new Set),this.listeners.get(e).add(t)}removeListener(e,t){this.removeEventListener(e,t)}removeEventListener(e,t){let r=this.listeners.get(e);r&&r.delete(t)}emit(e,t={}){e===`message`?this.onmessage(t):e===`close`?this.onclose(t):e===`error`?this.onerror(t):e===`open`&&this.onopen(t);let r=this.listeners.get(e);if(r)for(let e of r)e(t)}onclose(e){}onerror(e){}onmessage(e){}onopen(e){}send(e){if(this.readyState!==this.CLOSING&&this.readyState!==this.CLOSED&&(this.clientUpstreamWriter.write(new Uint8Array(e)),!this.fetchInitiated))switch(this.bufferedBytesFromClient=D$3([this.bufferedBytesFromClient,new Uint8Array(e)]),yt(this.port,this.bufferedBytesFromClient)){case!1:return;case`other`:this.emit(`error`,/* @__PURE__ */ Error(`Unsupported protocol`)),this.close();break;case`tls`:this.fetchOverTLS(),this.fetchInitiated=!0;break;case`http`:this.fetchOverHTTP(),this.fetchInitiated=!0}}async fetchOverTLS(){if(!this.CAroot)throw Error(`TLS protocol is only supported when the TCPOverFetchWebsocket is instantiated with a CAroot`);let e=await At({subject:{commonName:this.host,organizationName:this.host,countryName:`US`},issuer:this.CAroot.tbsDescription.subject},this.CAroot.keyPair),t=new ut;this.clientUpstream.readable.pipeTo(t.clientEnd.upstream.writable).catch(()=>{}),t.clientEnd.downstream.readable.pipeTo(this.clientDownstream.writable).catch(()=>{}),await t.TLSHandshake(e.keyPair.privateKey,[e.certificate,this.CAroot.certificate]);let{request:r,expectsContinue:i}=await g.parseHttpRequest(t.serverEnd.upstream.readable,this.host,`https`);if(i){let e=t.serverEnd.downstream.writable.getWriter();await e.write(new TextEncoder().encode(`HTTP/1.1 100 Continue\r
\r
`)),e.releaseLock()}try{await g.fetchRawResponseBytes(r,this.corsProxyUrl).pipeTo(t.serverEnd.downstream.writable)}catch{}}async fetchOverHTTP(){let{request:e,expectsContinue:t}=await g.parseHttpRequest(this.clientUpstream.readable,this.host,`http`);if(t){let e=this.clientDownstream.writable.getWriter();await e.write(new TextEncoder().encode(`HTTP/1.1 100 Continue\r
\r
`)),e.releaseLock()}try{await g.fetchRawResponseBytes(e,this.corsProxyUrl).pipeTo(this.clientDownstream.writable)}catch{}}close(){this.emit(`message`,{data:/* @__PURE__ */ new Uint8Array}),this.readyState=this.CLOSING,this.emit(`close`),this.readyState=this.CLOSED}};const pt=[`GET`,`POST`,`HEAD`,`PATCH`,`OPTIONS`,`DELETE`,`PUT`,`TRACE`];function yt(e,t){if(t.length<8)return!1;if(e===443&&t[0]===d.Handshake&&t[1]===3&&t[2]>=1&&t[2]<=3)return`tls`;let r=new TextDecoder(`latin1`,{fatal:!0}).decode(t);return pt.some(e=>r.startsWith(e+` `))?`http`:`other`}var g=class e{static fetchRawResponseBytes(t,r){return new ReadableStream({async start(i){var a;let s;try{s=await F$1(t,void 0,r)}catch(e){i.enqueue(new TextEncoder().encode(`HTTP/1.1 400 Bad Request\r
Content-Length: 0\r
\r
`)),i.error(e);return}i.enqueue(e.headersAsBytes(s));let C=s.body?.getReader();if(!C){i.close();return}let L=new TextEncoder;for(;;){let{done:e,value:t}=await C.read();if(t&&(i.enqueue(L.encode(`${t.length.toString(16)}\r
`)),i.enqueue(t),i.enqueue(L.encode(`\r
`))),e){i.enqueue(L.encode(`0\r
\r
`)),i.close();return}}}})}static headersAsBytes(e){let t=`HTTP/1.1 ${e.status} ${e.statusText}`,r={};e.headers.forEach((e,t)=>{r[t.toLowerCase()]=e}),delete r[`content-length`],delete r[`content-encoding`],r[`transfer-encoding`]=`chunked`;let i=[];for(let[e,t]of Object.entries(r))i.push(`${e}: ${t}`);let a=[t,...i].join(`\r
`)+`\r
\r
`;return new TextEncoder().encode(a)}static async parseHttpRequest(t,r,i){let a=/* @__PURE__ */ new Uint8Array,s=!1,C=-1,L=t.getReader();for(;C===-1;){let{done:e,value:t}=await L.read();if(e){s=!0;break}a=D$3([a,t]),C=mt(a,new Uint8Array([13,10,13,10]))}L.releaseLock();let $=a.slice(0,C),ue=e.parseRequestHeaders($),de=e.expectsContinue(ue.headers),fe=ue.headers.get(`Transfer-Encoding`)===null?`content-length`:`chunked`,pe=ue.headers.get(`Content-Length`)===null?void 0:parseInt(ue.headers.get(`Content-Length`),10),Oe=a.slice(C+4),Ae;if(ue.method!==`GET`&&ue.method!==`HEAD`){let e=t.getReader(),r=Oe.length,i=Oe.slice(-6),a=new TextEncoder().encode(`0\r
\r
`);Ae=new ReadableStream({async start(e){Oe.length>0&&e.enqueue(Oe),(s||fe===`content-length`&&pe!==void 0&&r>=pe)&&e.close()},async pull(t){let{done:s,value:C}=await e.read();r+=C?.length||0,C&&(t.enqueue(C),i=D$3([i,C||/* @__PURE__ */ new Uint8Array]).slice(-5)),(s||fe===`content-length`&&pe!==void 0&&r>=pe||fe===`chunked`&&i.every((e,t)=>e===a[t]))&&t.close()}}),fe===`chunked`&&(Ae=Ae.pipeThrough(new Et))}let je=ue.headers.get(`Host`)??r,Ne=new URL(ue.path,i+`://`+je),ze=e.normalizeRequestHeadersForFetch(ue.headers);return{request:new Request(Ne.toString(),{method:ue.method,headers:ze,body:Ae,duplex:Ae?`half`:void 0}),expectsContinue:de}}static parseRequestHeaders(e){let t=new TextDecoder().decode(e),[r,i]=t.split(`
`)[0].split(` `),a=new Headers;for(let e of t.split(`\r
`).slice(1)){if(e===``)break;let t=e.indexOf(`:`);if(t===-1)continue;let r=e.slice(0,t).trim(),i=e.slice(t+1).trimStart();r!==``&&a.set(r,i)}return{method:r,path:i,headers:a}}static expectsContinue(e){var t;return e.get(`Expect`)?.toLowerCase()===`100-continue`}static normalizeRequestHeadersForFetch(e){let t=new Headers(e);for(let e of[`Connection`,`Content-Length`,`Expect`,`Host`,`Keep-Alive`,`Proxy-Authenticate`,`Proxy-Authorization`,`TE`,`Trailer`,`Transfer-Encoding`,`Upgrade`,`User-Agent`])t.delete(e);return t}};function mt(e,t){let r=e.length,i=t.length,a=r-i;for(let r=0;r<=a;r++){let a=!0;for(let s=0;s<i;s++)if(e[r+s]!==t[s]){a=!1;break}if(a)return r}return-1}async function Lt(e=LatestSupportedPHPVersion){switch(e){case`8.5`:return(await Promise.resolve().then(()=>vacio_exports)).getIntlExtensionPath();case`8.4`:return(await Promise.resolve().then(()=>vacio_exports)).getIntlExtensionPath();case`8.3`:return(await import(`./web-8-3-DFq5wzqJ.js`)).getIntlExtensionPath();case`8.2`:return(await Promise.resolve().then(()=>vacio_exports)).getIntlExtensionPath();case`8.1`:return(await Promise.resolve().then(()=>vacio_exports)).getIntlExtensionPath();case`8.0`:return(await Promise.resolve().then(()=>vacio_exports)).getIntlExtensionPath();case`7.4`:return(await Promise.resolve().then(()=>vacio_exports)).getIntlExtensionPath()}throw Error(`Unsupported PHP version ${e}`)}async function gt(e,t,r,i=[]){return i.length?withResolvedPHPExtensions(r,await Promise.all(i.map(r=>It(e,t,r)))):r}async function It(e,t,r){if(isLegacyPHPVersion(e))throw Error(`Extensions are not available for legacy PHP ${e}.`);if(isPHPNextVersion(e))throw Error(`Extensions are not available for PHP next.`);if(typeof r==`object`&&`source`in r){if(t===`asyncify`)throw Error(`External PHP extensions require JSPI. Asyncify is only supported for PHP.wasm bundled extensions.`);return await resolvePHPExtension({...r,phpVersion:e})}let i=typeof r==`string`?r:r.name;if(i!==`intl`)throw Error(`Unknown bundled PHP web extension: ${String(i)}.`);let a=R(fetch),s=await Lt(e),C=(await Promise.resolve().then(()=>vacio_exports)).default,[L,$]=await Promise.all([s,C].map(async e=>{let t=await a(e);if(!t.ok)throw Error(`Failed to fetch bundled PHP web extension asset: ${t.url||e} (${t.status} ${t.statusText}).`);return await t.arrayBuffer()}));return await resolvePHPExtension({source:{format:`so`,name:`intl`,bytes:new Uint8Array(L)},phpVersion:e,env:{ICU_DATA:`/internal/shared`},extraFiles:{files:{"/internal/shared/icudt74l.dat":new Uint8Array($)}}})}const Kt=()=>({websocket:{decorator:e=>class extends e{constructor(){try{super()}catch{}}send(){return null}}}});async function zt(e,t={}){var r;`setImmediate`in globalThis||(globalThis.setImmediate=e=>setTimeout(e,0));let i=await jspi()?`jspi`:`asyncify`,a={...Kt(),...t.emscriptenOptions||{},phpWasmAsyncMode:i};t.tcpOverFetch&&(a=Tt(a,t.tcpOverFetch));let s=isLegacyPHPVersion(e),C=[...t.extensions??[]];if(t.withIntl&&!Dt(C,`intl`)&&C.push(`intl`),s){let e=await a,t=e.preRun||[];a={...e,preRun:[...t,createLegacyPhpIniPreRunStep()]}}if(s&&C.length)throw Error(`Extensions are not available for legacy PHP ${e}.`);s||(a=gt(e,i,await a,C));let[L,$]=await Promise.all([nt(e,i),a]);return(r=t.onPhpLoaderModuleLoaded)==null||r.call(t,L),await loadPHPRuntime(L,$)}function Dt(e,t){return e.some(e=>typeof e==`string`?e===t:!(`source`in e)&&e.name===t)}var esquema_sqlite_default=`-- ============================================================================\r
-- MintakaRQ — esquema para SQLite (solo para la DEMO EN VIVO: la API PHP corriendo en el navegador con php-wasm).\r
--\r
-- Es el estado final de las migraciones de MySQL (backend/src/main/resources/db/migration, V1 a V13) más las tablas que\r
-- la API crea al vuelo (presencia, usuario_fotos, rq_solicitud, soporte_evidencias, soporte_avisos), escrito en SQLite:\r
--   · DATETIME(6) se guarda como texto 'AAAA-MM-DD HH:MM:SS.ffffff' (UTC), BOOLEAN como 0/1 y JSON como texto.\r
--   · ON UPDATE CURRENT_TIMESTAMP(6) de MySQL se reproduce con un trigger por tabla (al final).\r
--   · COLLATE NOCASE donde MySQL compara sin distinguir mayúsculas (correos, nombres de catálogo, códigos).\r
-- Si se agrega una migración a MySQL, hay que reflejarla aquí.\r
-- ============================================================================\r
\r
PRAGMA foreign_keys = ON;\r
\r
CREATE TABLE roles (\r
    id             INTEGER PRIMARY KEY AUTOINCREMENT,\r
    codigo         TEXT NOT NULL UNIQUE COLLATE NOCASE,\r
    nombre         TEXT NOT NULL,\r
    creado_en      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),\r
    actualizado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))\r
);\r
\r
CREATE TABLE usuarios (\r
    id                   INTEGER PRIMARY KEY AUTOINCREMENT,\r
    correo               TEXT NOT NULL UNIQUE COLLATE NOCASE,\r
    nombre               TEXT NOT NULL,\r
    activo               INTEGER NOT NULL DEFAULT 1,\r
    azure_oid            TEXT NULL UNIQUE,\r
    ultimo_acceso        TEXT NULL,\r
    fondo                TEXT NULL,\r
    password_hash        TEXT NULL,\r
    password_cambiada_en TEXT NULL,\r
    creado_en            TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),\r
    actualizado_en       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))\r
);\r
\r
CREATE TABLE usuario_roles (\r
    usuario_id INTEGER NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,\r
    rol_id     INTEGER NOT NULL REFERENCES roles (id),\r
    PRIMARY KEY (usuario_id, rol_id)\r
);\r
\r
CREATE TABLE clientes (\r
    id             INTEGER PRIMARY KEY AUTOINCREMENT,\r
    nombre         TEXT NOT NULL UNIQUE COLLATE NOCASE,\r
    activo         INTEGER NOT NULL DEFAULT 1,\r
    creado_en      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),\r
    actualizado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))\r
);\r
\r
CREATE TABLE herramientas (\r
    id             INTEGER PRIMARY KEY AUTOINCREMENT,\r
    nombre         TEXT NOT NULL UNIQUE COLLATE NOCASE,\r
    activo         INTEGER NOT NULL DEFAULT 1,\r
    creado_en      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),\r
    actualizado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))\r
);\r
\r
CREATE TABLE estados (\r
    id             INTEGER PRIMARY KEY AUTOINCREMENT,\r
    codigo         TEXT NOT NULL UNIQUE COLLATE NOCASE,\r
    nombre         TEXT NOT NULL,\r
    orden          INTEGER NOT NULL,\r
    color          TEXT NOT NULL DEFAULT '#9A9DA3',\r
    es_inicial     INTEGER NOT NULL DEFAULT 0,\r
    es_final       INTEGER NOT NULL DEFAULT 0,\r
    creado_en      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),\r
    actualizado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))\r
);\r
\r
CREATE TABLE transiciones_permitidas (\r
    id                INTEGER PRIMARY KEY AUTOINCREMENT,\r
    estado_origen_id  INTEGER NOT NULL REFERENCES estados (id),\r
    estado_destino_id INTEGER NOT NULL REFERENCES estados (id),\r
    rol_id            INTEGER NOT NULL REFERENCES roles (id),\r
    UNIQUE (estado_origen_id, estado_destino_id, rol_id),\r
    CHECK (estado_origen_id <> estado_destino_id)\r
);\r
\r
CREATE TABLE contadores (\r
    nombre TEXT NOT NULL PRIMARY KEY,\r
    valor  INTEGER NOT NULL\r
);\r
\r
CREATE TABLE requerimientos (\r
    id               INTEGER PRIMARY KEY AUTOINCREMENT,\r
    codigo           TEXT NOT NULL UNIQUE COLLATE NOCASE,\r
    titulo           TEXT NOT NULL,\r
    cliente_id       INTEGER NULL REFERENCES clientes (id),\r
    fecha_inicio     TEXT NULL,\r
    fecha_fin        TEXT NULL,\r
    estado_actual_id INTEGER NOT NULL REFERENCES estados (id),\r
    creado_por       INTEGER NOT NULL REFERENCES usuarios (id),\r
    version          INTEGER NOT NULL DEFAULT 0,\r
    eliminado_en     TEXT NULL,\r
    portada_url      TEXT NULL,\r
    portada_color    TEXT NULL,\r
    terminado_en     TEXT NULL,\r
    creado_en        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),\r
    actualizado_en   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),\r
    CHECK (fecha_fin IS NULL OR fecha_inicio IS NULL OR fecha_fin >= fecha_inicio)\r
);\r
CREATE INDEX ix_rq_estado ON requerimientos (estado_actual_id, eliminado_en);\r
CREATE INDEX ix_rq_cliente ON requerimientos (cliente_id);\r
CREATE INDEX ix_rq_fecha_inicio ON requerimientos (fecha_inicio);\r
CREATE INDEX ix_rq_actualizado ON requerimientos (actualizado_en);\r
\r
CREATE TABLE rq_contenidos (\r
    rq_id           INTEGER NOT NULL PRIMARY KEY REFERENCES requerimientos (id) ON DELETE CASCADE,\r
    contenido       TEXT NULL,\r
    version         INTEGER NOT NULL DEFAULT 0,\r
    actualizado_por INTEGER NULL REFERENCES usuarios (id),\r
    resumen_texto   TEXT NULL,\r
    creado_en       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),\r
    actualizado_en  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))\r
);\r
\r
CREATE TABLE rq_responsables (\r
    rq_id      INTEGER NOT NULL REFERENCES requerimientos (id) ON DELETE CASCADE,\r
    usuario_id INTEGER NOT NULL REFERENCES usuarios (id),\r
    rol_en_rq  TEXT NOT NULL DEFAULT 'RESPONSABLE',\r
    creado_en  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),\r
    PRIMARY KEY (rq_id, usuario_id)\r
);\r
CREATE INDEX ix_resp_usuario ON rq_responsables (usuario_id);\r
\r
CREATE TABLE rq_herramientas (\r
    rq_id          INTEGER NOT NULL REFERENCES requerimientos (id) ON DELETE CASCADE,\r
    herramienta_id INTEGER NOT NULL REFERENCES herramientas (id),\r
    PRIMARY KEY (rq_id, herramienta_id)\r
);\r
\r
CREATE TABLE rq_historial_estados (\r
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,\r
    rq_id              INTEGER NOT NULL REFERENCES requerimientos (id) ON DELETE CASCADE,\r
    estado_anterior_id INTEGER NULL REFERENCES estados (id),\r
    estado_nuevo_id    INTEGER NOT NULL REFERENCES estados (id),\r
    usuario_id         INTEGER NOT NULL REFERENCES usuarios (id),\r
    comentario         TEXT NULL,\r
    creado_en          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))\r
);\r
CREATE INDEX ix_hist_estado_rq ON rq_historial_estados (rq_id, creado_en);\r
\r
CREATE TABLE rq_historial_cambios (\r
    id             INTEGER PRIMARY KEY AUTOINCREMENT,\r
    rq_id          INTEGER NOT NULL REFERENCES requerimientos (id) ON DELETE CASCADE,\r
    campo          TEXT NOT NULL,\r
    valor_anterior TEXT NULL,\r
    valor_nuevo    TEXT NULL,\r
    usuario_id     INTEGER NOT NULL REFERENCES usuarios (id),\r
    creado_en      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))\r
);\r
CREATE INDEX ix_hist_cambio_rq ON rq_historial_cambios (rq_id, creado_en);\r
\r
CREATE TABLE adjuntos_rq (\r
    id                   INTEGER PRIMARY KEY AUTOINCREMENT,\r
    rq_id                INTEGER NULL REFERENCES requerimientos (id) ON DELETE CASCADE,\r
    nombre_archivo       TEXT NOT NULL,\r
    clave_almacenamiento TEXT NOT NULL UNIQUE,\r
    tipo_mime            TEXT NOT NULL,\r
    tamano_bytes         INTEGER NOT NULL,\r
    tipo                 TEXT NOT NULL DEFAULT 'ADJUNTO' CHECK (tipo IN ('ADJUNTO', 'IMAGEN_EDITOR')),\r
    subido_por           INTEGER NOT NULL REFERENCES usuarios (id),\r
    eliminado_en         TEXT NULL,\r
    creado_en            TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))\r
);\r
CREATE INDEX ix_adjunto_rq ON adjuntos_rq (rq_id, eliminado_en);\r
\r
CREATE TABLE rq_comentarios (\r
    id           INTEGER PRIMARY KEY AUTOINCREMENT,\r
    rq_id        INTEGER NOT NULL REFERENCES requerimientos (id) ON DELETE CASCADE,\r
    usuario_id   INTEGER NOT NULL REFERENCES usuarios (id),\r
    texto        TEXT NOT NULL,\r
    eliminado_en TEXT NULL,\r
    creado_en    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))\r
);\r
CREATE INDEX ix_coment_rq ON rq_comentarios (rq_id, creado_en);\r
\r
CREATE TABLE rq_checklist (\r
    id             INTEGER PRIMARY KEY AUTOINCREMENT,\r
    rq_id          INTEGER NOT NULL REFERENCES requerimientos (id) ON DELETE CASCADE,\r
    texto          TEXT NOT NULL,\r
    hecho          INTEGER NOT NULL DEFAULT 0,\r
    orden          INTEGER NOT NULL DEFAULT 0,\r
    completado_por INTEGER NULL REFERENCES usuarios (id),\r
    responsable_id INTEGER NULL REFERENCES usuarios (id) ON DELETE SET NULL,\r
    creado_en      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),\r
    actualizado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))\r
);\r
CREATE INDEX ix_check_rq ON rq_checklist (rq_id, orden);\r
CREATE INDEX ix_check_responsable ON rq_checklist (responsable_id);\r
\r
CREATE TABLE notificaciones (\r
    id         INTEGER PRIMARY KEY AUTOINCREMENT,\r
    usuario_id INTEGER NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,\r
    rq_id      INTEGER NULL REFERENCES requerimientos (id) ON DELETE CASCADE,\r
    tipo       TEXT NOT NULL,\r
    mensaje    TEXT NOT NULL,\r
    actor_id   INTEGER NULL REFERENCES usuarios (id) ON DELETE SET NULL,\r
    leida      INTEGER NOT NULL DEFAULT 0,\r
    creado_en  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))\r
);\r
CREATE INDEX ix_notif_usuario ON notificaciones (usuario_id, leida, creado_en);\r
\r
CREATE TABLE paginas (\r
    id              INTEGER PRIMARY KEY AUTOINCREMENT,\r
    rq_id           INTEGER NULL REFERENCES requerimientos (id),\r
    ambito          TEXT NOT NULL CHECK (ambito IN ('RQ', 'PRIVADA', 'COMPARTIDA')),\r
    titulo          TEXT NOT NULL,\r
    icono           TEXT NULL,\r
    contenido       TEXT NULL,\r
    resumen_texto   TEXT NULL,\r
    propietario_id  INTEGER NOT NULL REFERENCES usuarios (id),\r
    actualizado_por INTEGER NULL REFERENCES usuarios (id),\r
    version         INTEGER NOT NULL DEFAULT 0,\r
    eliminado_en    TEXT NULL,\r
    creado_en       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),\r
    actualizado_en  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),\r
    CHECK ((ambito = 'RQ' AND rq_id IS NOT NULL) OR (ambito <> 'RQ' AND rq_id IS NULL))\r
);\r
CREATE INDEX ix_pag_rq ON paginas (rq_id, eliminado_en);\r
CREATE INDEX ix_pag_ambito ON paginas (ambito, propietario_id, eliminado_en);\r
\r
CREATE TABLE actividad (\r
    id        INTEGER PRIMARY KEY AUTOINCREMENT,\r
    rq_id     INTEGER NULL REFERENCES requerimientos (id) ON DELETE CASCADE,\r
    tipo      TEXT NOT NULL,\r
    mensaje   TEXT NOT NULL,\r
    actor_id  INTEGER NULL REFERENCES usuarios (id) ON DELETE SET NULL,\r
    creado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))\r
);\r
CREATE INDEX ix_actividad_fecha ON actividad (creado_en);\r
\r
CREATE TABLE solicitudes_eliminacion (\r
    id               INTEGER PRIMARY KEY AUTOINCREMENT,\r
    rq_id            INTEGER NOT NULL REFERENCES requerimientos (id),\r
    solicitante_id   INTEGER NOT NULL REFERENCES usuarios (id),\r
    motivo           TEXT NOT NULL,\r
    estado           TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE', 'APROBADA', 'RECHAZADA')),\r
    resuelto_por     INTEGER NULL REFERENCES usuarios (id),\r
    resuelto_en      TEXT NULL,\r
    comentario_admin TEXT NULL,\r
    creado_en        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))\r
);\r
CREATE INDEX ix_solic_estado ON solicitudes_eliminacion (estado, creado_en);\r
CREATE INDEX ix_solic_rq ON solicitudes_eliminacion (rq_id);\r
\r
CREATE TABLE rq_fases (\r
    id             INTEGER PRIMARY KEY AUTOINCREMENT,\r
    rq_id          INTEGER NOT NULL REFERENCES requerimientos (id) ON DELETE CASCADE,\r
    numero         INTEGER NOT NULL,\r
    titulo         TEXT NOT NULL,\r
    herramienta_id INTEGER NULL REFERENCES herramientas (id) ON DELETE SET NULL,\r
    responsable_id INTEGER NULL REFERENCES usuarios (id) ON DELETE SET NULL,\r
    fecha_inicio   TEXT NULL,\r
    fecha_fin      TEXT NULL,\r
    estado         TEXT NOT NULL DEFAULT 'PENDIENTE',\r
    creado_por     INTEGER NOT NULL REFERENCES usuarios (id),\r
    creado_en      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),\r
    actualizado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),\r
    terminado_en   TEXT NULL,\r
    UNIQUE (rq_id, numero)\r
);\r
CREATE INDEX ix_fase_responsable ON rq_fases (responsable_id, estado);\r
CREATE INDEX ix_fase_estado ON rq_fases (estado);\r
\r
CREATE TABLE soportes (\r
    id             INTEGER PRIMARY KEY AUTOINCREMENT,\r
    usuario_id     INTEGER NOT NULL REFERENCES usuarios (id),\r
    titulo         TEXT NOT NULL,\r
    cliente_id     INTEGER NULL REFERENCES clientes (id) ON DELETE SET NULL,\r
    herramienta_id INTEGER NULL REFERENCES herramientas (id) ON DELETE SET NULL,\r
    nota           TEXT NULL,\r
    inicio         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),\r
    cierre         TEXT NULL,\r
    minutos        INTEGER NULL,\r
    creado_en      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))\r
);\r
CREATE INDEX ix_soporte_usuario ON soportes (usuario_id, inicio);\r
CREATE INDEX ix_soporte_inicio ON soportes (inicio);\r
\r
-- Tablas que la API PHP crea al vuelo con CREATE TABLE IF NOT EXISTS\r
CREATE TABLE usuario_fotos (\r
    usuario_id     INTEGER NOT NULL PRIMARY KEY REFERENCES usuarios (id) ON DELETE CASCADE,\r
    url            TEXT NOT NULL,\r
    actualizado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))\r
);\r
\r
CREATE TABLE presencia (\r
    usuario_id  INTEGER NOT NULL PRIMARY KEY,\r
    nombre      TEXT NOT NULL,\r
    vista       TEXT NOT NULL,\r
    x           REAL NULL,\r
    y           REAL NULL,\r
    arrastrando TEXT NULL,\r
    actualizado TEXT NOT NULL\r
);\r
CREATE INDEX ix_presencia_actualizado ON presencia (actualizado);\r
\r
CREATE TABLE rq_solicitud (\r
    rq_id              INTEGER NOT NULL PRIMARY KEY REFERENCES requerimientos (id) ON DELETE CASCADE,\r
    direccion          TEXT NULL,\r
    solicitante_correo TEXT NULL\r
);\r
\r
CREATE TABLE soporte_evidencias (\r
    soporte_id INTEGER NOT NULL PRIMARY KEY REFERENCES soportes (id) ON DELETE CASCADE,\r
    url        TEXT NOT NULL,\r
    subido_en  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))\r
);\r
\r
CREATE TABLE soporte_avisos (\r
    soporte_id INTEGER NOT NULL REFERENCES soportes (id) ON DELETE CASCADE,\r
    nivel      TEXT NOT NULL,\r
    creado_en  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),\r
    PRIMARY KEY (soporte_id, nivel)\r
);\r
\r
-- ON UPDATE CURRENT_TIMESTAMP(6): si la sentencia no fijó actualizado_en, se pone la hora actual.\r
CREATE TRIGGER tr_roles_act AFTER UPDATE ON roles FOR EACH ROW WHEN NEW.actualizado_en IS OLD.actualizado_en\r
BEGIN UPDATE roles SET actualizado_en = strftime('%Y-%m-%d %H:%M:%f', 'now') WHERE rowid = NEW.rowid; END;\r
CREATE TRIGGER tr_usuarios_act AFTER UPDATE ON usuarios FOR EACH ROW WHEN NEW.actualizado_en IS OLD.actualizado_en\r
BEGIN UPDATE usuarios SET actualizado_en = strftime('%Y-%m-%d %H:%M:%f', 'now') WHERE rowid = NEW.rowid; END;\r
CREATE TRIGGER tr_clientes_act AFTER UPDATE ON clientes FOR EACH ROW WHEN NEW.actualizado_en IS OLD.actualizado_en\r
BEGIN UPDATE clientes SET actualizado_en = strftime('%Y-%m-%d %H:%M:%f', 'now') WHERE rowid = NEW.rowid; END;\r
CREATE TRIGGER tr_herramientas_act AFTER UPDATE ON herramientas FOR EACH ROW WHEN NEW.actualizado_en IS OLD.actualizado_en\r
BEGIN UPDATE herramientas SET actualizado_en = strftime('%Y-%m-%d %H:%M:%f', 'now') WHERE rowid = NEW.rowid; END;\r
CREATE TRIGGER tr_estados_act AFTER UPDATE ON estados FOR EACH ROW WHEN NEW.actualizado_en IS OLD.actualizado_en\r
BEGIN UPDATE estados SET actualizado_en = strftime('%Y-%m-%d %H:%M:%f', 'now') WHERE rowid = NEW.rowid; END;\r
CREATE TRIGGER tr_requerimientos_act AFTER UPDATE ON requerimientos FOR EACH ROW WHEN NEW.actualizado_en IS OLD.actualizado_en\r
BEGIN UPDATE requerimientos SET actualizado_en = strftime('%Y-%m-%d %H:%M:%f', 'now') WHERE rowid = NEW.rowid; END;\r
CREATE TRIGGER tr_rq_contenidos_act AFTER UPDATE ON rq_contenidos FOR EACH ROW WHEN NEW.actualizado_en IS OLD.actualizado_en\r
BEGIN UPDATE rq_contenidos SET actualizado_en = strftime('%Y-%m-%d %H:%M:%f', 'now') WHERE rowid = NEW.rowid; END;\r
CREATE TRIGGER tr_rq_checklist_act AFTER UPDATE ON rq_checklist FOR EACH ROW WHEN NEW.actualizado_en IS OLD.actualizado_en\r
BEGIN UPDATE rq_checklist SET actualizado_en = strftime('%Y-%m-%d %H:%M:%f', 'now') WHERE rowid = NEW.rowid; END;\r
CREATE TRIGGER tr_paginas_act AFTER UPDATE ON paginas FOR EACH ROW WHEN NEW.actualizado_en IS OLD.actualizado_en\r
BEGIN UPDATE paginas SET actualizado_en = strftime('%Y-%m-%d %H:%M:%f', 'now') WHERE rowid = NEW.rowid; END;\r
CREATE TRIGGER tr_rq_fases_act AFTER UPDATE ON rq_fases FOR EACH ROW WHEN NEW.actualizado_en IS OLD.actualizado_en\r
BEGIN UPDATE rq_fases SET actualizado_en = strftime('%Y-%m-%d %H:%M:%f', 'now') WHERE rowid = NEW.rowid; END;\r
\r
-- ============================================================================\r
-- Datos base (resultado final de V2, V3, V4, V8 y V10)\r
-- ============================================================================\r
INSERT INTO roles (id, codigo, nombre) VALUES\r
    (1, 'ADMIN', 'Administrador'),\r
    (2, 'ANALISTA', 'Analista'),\r
    (3, 'DESARROLLADOR', 'Desarrollador'),\r
    (4, 'QA', 'QA'),\r
    (5, 'COORDINADOR', 'Coordinador de desarrollo'),\r
    (6, 'COMERCIAL', 'Comercial');\r
\r
INSERT INTO estados (id, codigo, nombre, orden, color, es_inicial, es_final) VALUES\r
    (1, 'PENDIENTE',     'Pendiente',     1, '#D97706', 1, 0),\r
    (2, 'CALIDAD',       'En Calidad',    4, '#2563EB', 0, 0),\r
    (3, 'TERMINADO',     'Terminado',     5, '#16A34A', 0, 1),\r
    (4, 'ASIGNADO',      'Asignado',      2, '#8B5CF6', 0, 0),\r
    (5, 'EN_DESARROLLO', 'En desarrollo', 3, '#0D9488', 0, 0);\r
\r
-- Matriz de V10: asignar/devolver (admin, coordinador); trabajar (+ desarrollador); confirmar, rechazar y reabrir (admin, coordinador)\r
INSERT INTO transiciones_permitidas (estado_origen_id, estado_destino_id, rol_id)\r
SELECT o.id, d.id, r.id FROM estados o, estados d, roles r\r
WHERE r.codigo IN ('ADMIN', 'COORDINADOR')\r
  AND ((o.codigo = 'PENDIENTE' AND d.codigo = 'ASIGNADO') OR (o.codigo = 'ASIGNADO' AND d.codigo = 'PENDIENTE'));\r
INSERT INTO transiciones_permitidas (estado_origen_id, estado_destino_id, rol_id)\r
SELECT o.id, d.id, r.id FROM estados o, estados d, roles r\r
WHERE r.codigo IN ('ADMIN', 'COORDINADOR', 'DESARROLLADOR')\r
  AND ((o.codigo = 'ASIGNADO' AND d.codigo = 'EN_DESARROLLO')\r
    OR (o.codigo = 'EN_DESARROLLO' AND d.codigo = 'ASIGNADO')\r
    OR (o.codigo = 'EN_DESARROLLO' AND d.codigo = 'CALIDAD'));\r
INSERT INTO transiciones_permitidas (estado_origen_id, estado_destino_id, rol_id)\r
SELECT o.id, d.id, r.id FROM estados o, estados d, roles r\r
WHERE r.codigo IN ('ADMIN', 'COORDINADOR')\r
  AND ((o.codigo = 'CALIDAD' AND d.codigo = 'TERMINADO')\r
    OR (o.codigo = 'CALIDAD' AND d.codigo = 'EN_DESARROLLO')\r
    OR (o.codigo = 'TERMINADO' AND d.codigo = 'EN_DESARROLLO'));\r
\r
INSERT INTO herramientas (nombre) VALUES ('App Web'), ('App Móvil');\r
\r
INSERT INTO contadores (nombre, valor) VALUES ('RQ', 0);\r
`;const ORDEN=[`PENDIENTE`,`ASIGNADO`,`EN_DESARROLLO`,`CALIDAD`,`TERMINADO`];function dia(e){let t=/* @__PURE__ */ new Date;return t.setDate(t.getDate()+e),`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,`0`)}-${String(t.getDate()).padStart(2,`0`)}`}const doc=(...e)=>({type:`doc`,content:e}),titulo=e=>({type:`heading`,attrs:{level:2},content:[{type:`text`,text:e}]}),parrafo=e=>({type:`paragraph`,content:[{type:`text`,text:e}]}),lista=(...e)=>({type:`bulletList`,content:e.map(e=>({type:`listItem`,content:[parrafo(e)]}))});async function sembrar(e){let t=new TextEncoder,r=new TextDecoder,i={};async function a(a,s,C,L){let $={accept:`application/json`};a&&($.authorization=`Bearer `+i[a]);let ue;L!==void 0&&($[`content-type`]=`application/json`,ue=t.encode(JSON.stringify(L)));let de=C.indexOf(`?`),fe=await e({url:`/api/index.php?_r=`+encodeURIComponent(de<0?C:C.slice(0,de))+(de<0?``:`&`+C.slice(de+1)),method:s,headers:$,body:ue}),pe=r.decode(fe.body);if(fe.status>=400)throw Error(`${s} ${C} → ${fe.status} ${pe}`);return pe?JSON.parse(pe):null}async function s(e,t){try{await t()}catch(t){console.warn(`[demo] no se pudo sembrar:`,e,t)}}let C=async(e,t)=>{i[e]=(await a(null,`POST`,`/api/auth/dev-login`,{correo:t})).token};await C(`admin`,`admin@dev.local`);let L={};for(let e of await a(`admin`,`GET`,`/api/usuarios`))L[e.correo.split(`@`)[0]]=e.id;for(let[e,t,r]of[[`coord`,`Carmen Coordinadora`,`COORDINADOR`],[`comercial`,`Raúl Comercial`,`COMERCIAL`],[`mateo`,`Mateo Mendoza`,`DESARROLLADOR`],[`lucia`,`Lucía Paredes`,`DESARROLLADOR`]])L[e]=(await a(`admin`,`POST`,`/api/usuarios`,{correo:`${e}@dev.local`,nombre:t,roles:[r]})).id;for(let e of[`coord`,`analista`,`comercial`,`dev`,`mateo`,`lucia`,`qa`])await C(e,`${e}@dev.local`);let $=[];for(let e of[`Distribuidora Andina`,`Farmacias del Pacífico`,`Supermercados La Costa`,`Ferretería El Tornillo`])$.push((await a(`analista`,`POST`,`/api/clientes`,{nombre:e})).id);let ue=await a(`admin`,`GET`,`/api/herramientas`),de=ue.find(e=>e.nombre===`App Web`).id,fe=ue.find(e=>e.nombre===`App Móvil`).id,pe=Object.fromEntries((await a(`admin`,`GET`,`/api/flujo`)).estados.map(e=>[e.codigo,e.id])),Oe=[{t:`Reporte de ventas por zona en el panel`,por:`analista`,cli:0,h:[de],hasta:`TERMINADO`,resp:[`dev`],ini:-24,fin:-10},{t:`Panel de indicadores para gerencia`,por:`analista`,cli:1,h:[de],hasta:`TERMINADO`,resp:[`mateo`],ini:-18,fin:-6},{t:`Avisar al supervisor cuando un local no fue visitado`,por:`analista`,cli:2,h:[fe,de],hasta:`CALIDAD`,resp:[`lucia`],ini:-9,fin:1},{t:`Subir las fotos más rápido con conexión lenta`,por:`comercial`,cli:0,h:[fe],hasta:`CALIDAD`,resp:[`dev`],ini:-7,fin:2},{t:`Modo sin conexión para el registro de pedidos`,por:`analista`,cli:2,h:[fe,de],hasta:`EN_DESARROLLO`,resp:[`dev`,`mateo`],ini:-5,fin:9},{t:`Exportar el inventario a Excel`,por:`analista`,cli:3,h:[de],hasta:`EN_DESARROLLO`,resp:[`mateo`],ini:-10,fin:-1},{t:`Corregir el cálculo de descuentos por volumen`,por:`comercial`,cli:1,h:[de],hasta:`EN_DESARROLLO`,resp:[`lucia`],ini:-3,fin:2},{t:`Cambiar el logo y los colores de la app`,por:`comercial`,cli:1,h:[fe],hasta:`ASIGNADO`,resp:[`mateo`],ini:1,fin:4},{t:`Validar el RUC al crear clientes`,por:`analista`,cli:3,h:[de],hasta:`ASIGNADO`,resp:[`lucia`],ini:2,fin:6},{t:`Filtro por fecha en el historial de visitas`,por:`analista`,cli:0,h:[de],hasta:`PENDIENTE`},{t:`Firma del cliente al entregar el pedido`,por:`comercial`,cli:2,h:[fe],hasta:`PENDIENTE`},{t:`Recordatorio por correo de cobros vencidos`,por:`analista`,cli:3,h:[de],hasta:`PENDIENTE`}],Ae=[];for(let e of Oe)await s(e.t,async()=>{let t=(await a(e.por,`POST`,`/api/rqs`,{titulo:e.t,clienteId:$[e.cli],herramientaIds:e.h})).rq.id;if(Ae.push(t),!e.resp)return;let r=await a(`coord`,`PUT`,`/api/rqs/${t}/responsables`,{usuarioIds:e.resp.map(e=>L[e]),fechaInicio:dia(e.ini),fechaFin:dia(e.fin)}),i=(r.rq??r).estado.codigo;for(;ORDEN.indexOf(i)<ORDEN.indexOf(e.hasta);){let r=ORDEN[ORDEN.indexOf(i)+1];await a(r===`EN_DESARROLLO`||r===`CALIDAD`?e.resp[0]:`coord`,`POST`,`/api/rqs/${t}/transicion`,{estadoDestinoId:pe[r]}),i=r}});let[je,,Ne,ze,Be,Ve,,,,Ue]=Ae,Ge=(e,t,r)=>s(`especificación `+e,async()=>{if(!e)return;let i=(await a(t,`GET`,`/api/rqs/${e}`)).contenidoVersion;await a(t,`PUT`,`/api/rqs/${e}/contenido`,{contenido:r,version:i??0})});await Ge(Be,`dev`,doc(titulo(`Qué se pide`),parrafo(`Los vendedores pierden pedidos cuando entran a zonas sin señal. La app debe guardar el pedido en el teléfono y enviarlo sola cuando vuelva la conexión.`),titulo(`Criterios de aceptación`),lista(`El pedido se guarda aunque no haya internet.`,`Se envía solo al recuperar la señal, sin duplicarse.`,`El panel web muestra cuántos pedidos faltan por sincronizar.`))),await Ge(je,`dev`,doc(titulo(`Resumen`),parrafo(`Gráfico de ventas por zona y por semana en el panel web, con filtro por vendedor y exportación a CSV.`))),await s(`fases`,async()=>{if(!Be)return;let e=await a(`dev`,`POST`,`/api/rqs/${Be}/fases`,{titulo:`App móvil: guardar pedidos sin señal`,herramientaId:fe}),t=await a(`dev`,`POST`,`/api/rqs/${Be}/fases`,{titulo:`Panel web: pedidos pendientes de sincronizar`,herramientaId:de});await a(`coord`,`PUT`,`/api/rqs/${Be}/fases/${e.id}/asignacion`,{responsableId:L.dev,fechaInicio:dia(-5),fechaFin:dia(4)}),await a(`coord`,`PUT`,`/api/rqs/${Be}/fases/${t.id}/asignacion`,{responsableId:L.mateo,fechaInicio:dia(2),fechaFin:dia(9)}),await a(`dev`,`POST`,`/api/rqs/${Be}/fases/${e.id}/estado`,{estado:`EN_DESARROLLO`})}),await s(`checklist`,async()=>{if(Be)for(let[e,t,r]of[[`Guardar los pedidos en SQLite dentro del teléfono`,`dev`,!0],[`Cola de envío con reintentos`,`dev`,!1],[`Evitar pedidos duplicados al reenviar`,`dev`,!1],[`Contador de pendientes en el panel`,`mateo`,!1]]){let i=await a(`dev`,`POST`,`/api/rqs/${Be}/checklist`,{texto:e,responsableId:L[t]});r&&await a(`dev`,`PUT`,`/api/checklist/${i.id}`,{hecho:!0})}});let qe=(e,t,r)=>s(`comentario`,async()=>{e&&await a(t,`POST`,`/api/rqs/${e}/comentarios`,{texto:r})});await qe(Ne,`qa`,`Probado en Android 13 y 14: el aviso llega bien. Falta revisarlo en iPhone.`),await qe(ze,`qa`,`Con 3G ahora tarda unos 4 segundos por foto; antes eran 20.`),await qe(Ve,`coord`,`Mateo, ya pasó la fecha. ¿Qué falta para terminarlo?`),await qe(Ve,`mateo`,`Con 20 000 filas tardaba demasiado; lo estoy cambiando para que se descargue por partes. Mañana queda.`),await qe(Ue,`comercial`,`El cliente lo necesita para la auditoría de fin de mes.`),await qe(Be,`mateo`,`Empiezo la parte del panel cuando Diego deje lista la cola de envío.`),await s(`soportes`,async()=>{await a(`mateo`,`POST`,`/api/soportes`,{titulo:`Ayuda para importar clientes desde Excel`,clienteId:$[3],herramientaId:de,terminado:!0,minutos:45}),await a(`lucia`,`POST`,`/api/soportes`,{titulo:`Recuperar el acceso de un supervisor`,clienteId:$[1],herramientaId:de,terminado:!0,minutos:25}),await a(`dev`,`POST`,`/api/soportes`,{titulo:`Un vendedor no ve su ruta del día`,clienteId:$[0],herramientaId:fe,terminado:!0,minutos:20}),await a(`dev`,`POST`,`/api/soportes`,{titulo:`La app de un vendedor no sincroniza`,clienteId:$[2],herramientaId:fe,nota:`Lo reportó el supervisor por WhatsApp`})}),await s(`páginas`,async()=>{await a(`coord`,`POST`,`/api/paginas`,{titulo:`Cómo pedimos un requerimiento`,ambito:`COMPARTIDA`,contenido:doc(parrafo(`Antes de crear un RQ, revisa que no exista uno parecido en la tabla.`),lista(`Título corto que diga qué se quiere lograr.`,`Cliente y herramienta afectada.`,`En la especificación: el problema, quién lo sufre y cómo sabremos que quedó bien.`))}),await a(`coord`,`POST`,`/api/paginas`,{titulo:`Antes de pasar a Calidad`,ambito:`COMPARTIDA`,contenido:doc(lista(`Probado en un teléfono real.`,`Checklist del RQ completo.`,`Comentario con lo que cambió y cómo probarlo.`))}),await a(`dev`,`POST`,`/api/paginas`,{titulo:`Mis pendientes`,ambito:`PRIVADA`,contenido:doc(parrafo(`Revisar la cola de envío con Mateo el jueves.`))})})}const VERSION_DATOS=1,IDB=`mintakarq-demo`,fuentes=/* #__PURE__ */ Object.assign({"../../../php/api/index.php":api_default,"../../../php/api/src/Adjuntos.php":Adjuntos_default,"../../../php/api/src/Alertas.php":Alertas_default,"../../../php/api/src/Almacenamiento.php":Almacenamiento_default,"../../../php/api/src/AlmacenamientoAzure.php":AlmacenamientoAzure_default,"../../../php/api/src/AlmacenamientoLocal.php":AlmacenamientoLocal_default,"../../../php/api/src/Atencion.php":Atencion_default,"../../../php/api/src/Auth.php":Auth_default,"../../../php/api/src/AuthApi.php":AuthApi_default,"../../../php/api/src/Catalogos.php":Catalogos_default,"../../../php/api/src/Config.php":Config_default,"../../../php/api/src/Db.php":Db_default,"../../../php/api/src/DialectoSqlite.php":DialectoSqlite_default,"../../../php/api/src/Eliminacion.php":Eliminacion_default,"../../../php/api/src/Fases.php":Fases_default,"../../../php/api/src/Flujo.php":Flujo_default,"../../../php/api/src/Fotos.php":Fotos_default,"../../../php/api/src/Http.php":Http_default,"../../../php/api/src/ImportacionApi.php":ImportacionApi_default,"../../../php/api/src/ImportadorSmartsheet.php":ImportadorSmartsheet_default,"../../../php/api/src/Jwt.php":Jwt_default,"../../../php/api/src/Kpis.php":Kpis_default,"../../../php/api/src/Microsoft.php":Microsoft_default,"../../../php/api/src/NegocioException.php":NegocioException_default,"../../../php/api/src/Notificaciones.php":Notificaciones_default,"../../../php/api/src/Notificador.php":Notificador_default,"../../../php/api/src/Paginas.php":Paginas_default,"../../../php/api/src/Permisos.php":Permisos_default,"../../../php/api/src/Presencia.php":Presencia_default,"../../../php/api/src/Router.php":Router_default,"../../../php/api/src/RqExtras.php":RqExtras_default,"../../../php/api/src/Rqs.php":Rqs_default,"../../../php/api/src/Salud.php":Salud_default,"../../../php/api/src/Solicitud.php":Solicitud_default,"../../../php/api/src/Soportes.php":Soportes_default,"../../../php/api/src/TextoPlano.php":TextoPlano_default,"../../../php/api/src/Usuarios.php":Usuarios_default,"../../../php/api/src/Util.php":Util_default,"../../../php/api/src/Validar.php":Validar_default,"../../../php/api/src/bootstrap.php":bootstrap_default,"../../../php/api/src/rutas.php":rutas_default});let php,handler,cola=Promise.resolve(),guardado;const avisar=e=>self.postMessage({tipo:`progreso`,texto:e});function abrir(){return new Promise((e,t)=>{let r=indexedDB.open(IDB,1);r.onupgradeneeded=()=>r.result.createObjectStore(`estado`),r.onsuccess=()=>e(r.result),r.onerror=()=>t(r.error)})}async function leerGuardado(){let e=await abrir();try{return await new Promise((t,r)=>{let i=e.transaction(`estado`).objectStore(`estado`).get(`datos`);i.onsuccess=()=>t(i.result),i.onerror=()=>r(i.error)})}finally{e.close()}}async function escribirGuardado(e){let t=await abrir();try{await new Promise((r,i)=>{let a=t.transaction(`estado`,`readwrite`);a.objectStore(`estado`).put(e,`datos`),a.oncomplete=()=>r(),a.onerror=()=>i(a.error)})}finally{t.close()}}function guardar(){let e={},t=r=>{for(let i of php.listFiles(r)){let a=`${r}/${i}`;php.isDir(a)?t(a):e[a]=php.readFileAsBuffer(a)}};return t(`/datos`),escribirGuardado({version:VERSION_DATOS,archivos:e})}function programarGuardado(){clearTimeout(guardado),guardado=setTimeout(()=>void(cola=cola.then(guardar).catch(e=>console.error(`[demo] no se pudo guardar`,e))),400)}function crearDirs(e){let t=``;for(let r of e.split(`/`).filter(Boolean))t+=`/`+r,php.fileExists(t)||php.mkdir(t)}async function iniciar(){avisar(`Descargando PHP 8.3 compilado a WebAssembly…`),php=new PHP(await zt(`8.3`,{emscriptenOptions:{processId:1}})),avisar(`Copiando la API PHP al sistema de archivos virtual…`);for(let[e,t]of Object.entries(fuentes)){let r=`/app/api/`+e.split(`/php/api/`)[1];crearDirs(r.slice(0,r.lastIndexOf(`/`))),php.writeFile(r,t)}crearDirs(`/datos/storage`);let e=await leerGuardado(),t=e?.version===VERSION_DATOS;if(t)for(let[t,r]of Object.entries(e.archivos))crearDirs(t.slice(0,t.lastIndexOf(`/`))),php.writeFile(t,r);else{let e=crypto.getRandomValues(/* @__PURE__ */ new Uint8Array(32));php.writeFile(`/datos/jwt.txt`,Array.from(e,e=>e.toString(16).padStart(2,`0`)).join(``))}if(php.writeFile(`/app/api/config.local.php`,`<?php return [
    'DB_DRIVER' => 'sqlite',
    'DB_PATH' => '/datos/gestor_rq.sqlite',
    'DEV_LOGIN' => 'true',
    'DEV_CORREOS' => 'admin@dev.local,coord@dev.local,analista@dev.local,dev@dev.local,qa@dev.local,comercial@dev.local',
    'LOGIN_TRADICIONAL' => 'false',
    'JWT_SECRET' => trim(file_get_contents('/datos/jwt.txt')),
    'STORAGE_TIPO' => 'local',
    'STORAGE_ROOT' => '/datos/storage',
    'TIMEZONE' => 'America/Guayaquil',
  ];`),handler=new PHPRequestHandler({phpFactory:async()=>php,documentRoot:`/app`,absoluteUrl:`http://demo.local`}),!t){avisar(`Creando la base SQLite y los datos de ejemplo…`),php.writeFile(`/tmp/esquema.sql`,esquema_sqlite_default);let e=await php.run({code:`<?php
      $pdo = new PDO('sqlite:/datos/gestor_rq.sqlite', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
      $pdo->exec(file_get_contents('/tmp/esquema.sql'));
      // Los usuarios iniciales (el resto lo crea el administrador por la API, en sembrar.ts)
      foreach ([['admin@dev.local', 'Andrea Admin', 'ADMIN'], ['analista@dev.local', 'Ana Analista', 'ANALISTA'],
                ['dev@dev.local', 'Diego Desarrollador', 'DESARROLLADOR'], ['qa@dev.local', 'Quino QA', 'QA']] as $u) {
        $pdo->prepare('INSERT INTO usuarios (correo, nombre) VALUES (?, ?)')->execute([$u[0], $u[1]]);
        $pdo->prepare('INSERT INTO usuario_roles (usuario_id, rol_id) SELECT ?, id FROM roles WHERE codigo = ?')
            ->execute([$pdo->lastInsertId(), $u[2]]);
      }`});if(e.errors)throw Error(e.errors);await sembrar(atender),await guardar()}avisar(`Listo`)}function atender(e){let t=cola.then(async()=>{let t=await handler.request({url:e.url,method:e.method,headers:e.headers,body:e.body}),r={};for(let[e,i]of Object.entries(t.headers))r[e]=i.join(`, `);return e.method!==`GET`&&!e.url.includes(`%2Fapi%2Fpresencia`)&&programarGuardado(),{status:t.httpStatusCode,headers:r,body:t.bytes.slice()}});return cola=t.catch(()=>void 0),t}const listo=iniciar();listo.then(()=>self.postMessage({tipo:`listo`}),e=>self.postMessage({tipo:`error`,texto:String(e?.message??e)})),self.onmessage=async e=>{if(e.data?.tipo===`borrar`){clearTimeout(guardado),await cola,indexedDB.deleteDatabase(IDB),self.postMessage({tipo:`borrado`});return}let t=e.ports[0];if(t)try{await listo;let r=await atender(e.data);t.postMessage(r,[r.body.buffer])}catch(e){console.error(`[demo]`,e);let r=new TextEncoder().encode(JSON.stringify({codigo:`ERROR_DEMO`,mensaje:`La demo no pudo atender la petición`}));t.postMessage({status:500,headers:{"content-type":`application/json`},body:r},[r.buffer])}};export{vacio_exports as n,jspi as t};