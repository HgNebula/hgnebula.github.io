var __vite_glob_0_0=`<?php\r
\r
/**\r
 * RigelTrace - configuracion remota de la libreria Android (interruptor de captura).\r
 *\r
 * GET  config.php?cuenta=capacitacion   ->   {"estado":"1","cuenta":"capacitacion","activo":true}\r
 *\r
 * "activo" = false  => las apps de esa cuenta dejan de guardar y enviar reportes (se cambia en el panel, pagina Ajustes).\r
 * La libreria 1.2.0 lo consulta al abrir la app (como maximo cada 6 horas) y recuerda la ultima respuesta; si el servidor no\r
 * responde, sigue con lo que sabia. Solo devuelve un si/no, por eso no pide llave.\r
 */\r
\r
require_once __DIR__ . '/../web/DataSource.php';\r
\r
header('Content-Type: application/json; charset=utf-8');\r
header('Cache-Control: no-store');\r
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);\r
\r
function rt_cfg_responder($datos)\r
{\r
    echo json_encode($datos);\r
    exit;\r
}\r
\r
$cuenta = (isset($_GET['cuenta']) && is_scalar($_GET['cuenta'])) ? strtolower(trim((string)$_GET['cuenta'])) : '';\r
if (!preg_match('/^[a-z0-9_-]{1,30}$/', $cuenta)) {\r
    rt_cfg_responder(array('estado' => '3', 'mensaje' => 'Cuenta invalida'));\r
}\r
\r
try {\r
    $db = new \\Phppot\\DataSource();\r
    try {\r
        $fila = $db->select('SELECT captura_activa FROM cuentas WHERE cuenta = ? AND activa = 1 LIMIT 1', 's', array($cuenta));\r
    } catch (\\mysqli_sql_exception $e) {\r
        // Sin la columna (falta sql/40) la captura se considera encendida\r
        if (stripos($e->getMessage(), 'captura_activa') === false) {\r
            throw $e;\r
        }\r
        $fila = $db->select('SELECT 1 AS captura_activa FROM cuentas WHERE cuenta = ? AND activa = 1 LIMIT 1', 's', array($cuenta));\r
    }\r
    if (empty($fila)) {\r
        rt_cfg_responder(array('estado' => '3', 'mensaje' => 'Cuenta desconocida'));\r
    }\r
    rt_cfg_responder(array('estado' => '1', 'cuenta' => $cuenta, 'activo' => ((int)$fila[0]['captura_activa'] !== 0)));\r
} catch (\\Throwable $e) {\r
    error_log('RigelTrace: error en config.php: ' . $e->getMessage());\r
    // El estado 2 le dice a la libreria que no cambie lo que ya sabia\r
    rt_cfg_responder(array('estado' => '2', 'mensaje' => 'No disponible'));\r
}\r
`,__vite_glob_0_1=`<?php\r
\r
/**\r
 * RigelTrace - receptor de reportes de error de las apps (multi-cuenta).\r
 *\r
 * Recibe un POST con JSON y lo guarda en la tabla \`errores\` de la base de RigelTrace.\r
 * Ya no depende de el receptor anterior: usa su propia conexion (web/DataSource.php + web/config.local.php).\r
 *\r
 * Campo que identifica la app:  "cuenta"  (texto en minusculas, ej. "ventas", "pedidos"). Debe existir y estar activa en la tabla \`cuentas\`.\r
 *   - Si NO llega (o llega vacio) se asume "ventas", para no romper a la app de Ventas que todavia no lo envia.\r
 *   - Si la cuenta tiene llave registrada (cuentas.llave_hash), la app debe enviarla en el encabezado  X-App-Key.\r
 *\r
 * Respuesta (JSON):  estado 1 = guardado, 2 = fallo del servidor (la app reintenta), 3 = reporte invalido (la app lo descarta).\r
 * Ver docs/CONTRATO_RECEPTOR.md.\r
 */\r
\r
require_once __DIR__ . '/../web/DataSource.php';\r
\r
header('Content-Type: application/json; charset=utf-8');\r
// Que los errores de MySQL lancen excepcion (se atrapan abajo y se responde estado 2)\r
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);\r
\r
const RT_CUENTA_POR_DEFECTO = 'ventas';\r
\r
function rt_responder($estado, $mensaje, $extra = array())\r
{\r
    echo json_encode(array_merge(array('estado' => (string)$estado, 'mensaje' => $mensaje), $extra));\r
    exit;\r
}\r
\r
// Corta el texto al largo maximo (en caracteres) y lo deja como cadena\r
function rt_texto($valor, $max)\r
{\r
    if (!is_scalar($valor)) {\r
        return '';\r
    }\r
    $valor = (string)$valor;\r
    return function_exists('mb_substr') ? mb_substr($valor, 0, $max, 'UTF-8') : substr($valor, 0, $max);\r
}\r
\r
function rt_numero($valor)\r
{\r
    return (is_numeric($valor)) ? (int)$valor : null;\r
}\r
\r
// Limpia el "contexto" que envia la libreria (grupos de datos del equipo y de la app) y lo deja como texto JSON.\r
// Solo se aceptan claves cortas y valores simples, hasta 2 niveles; si pasa del tope se descarta (devuelve null).\r
function rt_contexto($valor)\r
{\r
    if (!is_array($valor)) {\r
        return null;\r
    }\r
    $limpio = array();\r
    $cuenta = 0;\r
    foreach ($valor as $grupo => $datos) {\r
        if (!is_string($grupo) || !preg_match('/^[A-Za-z0-9_.-]{1,40}$/', $grupo) || !is_array($datos)) {\r
            continue;\r
        }\r
        foreach ($datos as $clave => $dato) {\r
            if (!is_string($clave) || !preg_match('/^[A-Za-z0-9_.-]{1,40}$/', $clave) || !is_scalar($dato) || $cuenta >= 80) {\r
                continue;\r
            }\r
            $limpio[$grupo][$clave] = is_string($dato) ? rt_texto($dato, 300) : $dato;\r
            $cuenta++;\r
        }\r
    }\r
    if (empty($limpio)) {\r
        return null;\r
    }\r
    $json = json_encode($limpio, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);\r
    return ($json !== false && strlen($json) <= 8000) ? $json : null;\r
}\r
\r
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {\r
    http_response_code(405);\r
    rt_responder(3, 'Metodo no permitido');\r
}\r
\r
$crudo = file_get_contents('php://input');\r
// Un reporte normal pesa pocos KB; se rechaza lo desproporcionado\r
if ($crudo === false || strlen($crudo) > 200000) {\r
    rt_responder(3, 'Reporte invalido');\r
}\r
\r
$body = json_decode($crudo, true);\r
if (!is_array($body) || (empty($body['excepcion']) && empty($body['mensaje']) && empty($body['stacktrace']))) {\r
    rt_responder(3, 'Reporte invalido');\r
}\r
\r
// ---- Cuenta (app de origen)\r
$cuenta = (isset($body['cuenta']) && is_scalar($body['cuenta'])) ? strtolower(trim((string)$body['cuenta'])) : '';\r
if ($cuenta === '') {\r
    $cuenta = RT_CUENTA_POR_DEFECTO;\r
}\r
if (!preg_match('/^[a-z0-9_-]{1,30}$/', $cuenta)) {\r
    rt_responder(3, 'Cuenta invalida');\r
}\r
\r
// ---- Subcuenta (opcional): un nivel dentro de la cuenta, p. ej. el cliente del alumno en Capacitación. Se guarda en MAYUSCULAS.\r
$subcuenta = rt_texto(isset($body['subcuenta']) ? trim((string)(is_scalar($body['subcuenta']) ? $body['subcuenta'] : '')) : '', 40);\r
$subcuenta = preg_replace('/[\\x00-\\x1F\\x7F]/', '', $subcuenta);\r
$subcuenta = function_exists('mb_strtoupper') ? mb_strtoupper($subcuenta, 'UTF-8') : strtoupper($subcuenta);\r
\r
$tipo = (isset($body['tipo']) && in_array($body['tipo'], array('CAPTURADO', 'TECLADO', 'ANR', 'SALIDA'), true)) ? $body['tipo'] : 'CRASH';\r
\r
$d = array(\r
    'fecha_dispositivo' => rt_texto(isset($body['fecha_dispositivo']) ? $body['fecha_dispositivo'] : '', 25),\r
    'usuario' => rt_texto(isset($body['usuario']) ? $body['usuario'] : '', 100),\r
    'origen' => rt_texto(isset($body['origen']) ? $body['origen'] : '', 150),\r
    'excepcion' => rt_texto(isset($body['excepcion']) ? $body['excepcion'] : '', 255),\r
    'mensaje' => rt_texto(isset($body['mensaje']) ? $body['mensaje'] : '', 2000),\r
    'stacktrace' => rt_texto(isset($body['stacktrace']) ? $body['stacktrace'] : '', 15000),\r
    'huella' => rt_texto(isset($body['huella']) ? $body['huella'] : '', 32),\r
    'pantalla' => rt_texto(isset($body['pantalla']) ? $body['pantalla'] : '', 150),\r
    'breadcrumbs' => rt_texto(isset($body['breadcrumbs']) ? $body['breadcrumbs'] : '', 4000),\r
    'app_version' => rt_texto(isset($body['app_version']) ? $body['app_version'] : '', 40),\r
    'android' => rt_texto(isset($body['android']) ? $body['android'] : '', 30),\r
    'sdk' => rt_numero(isset($body['sdk']) ? $body['sdk'] : null),\r
    'fabricante' => rt_texto(isset($body['fabricante']) ? $body['fabricante'] : '', 60),\r
    'modelo' => rt_texto(isset($body['modelo']) ? $body['modelo'] : '', 80),\r
    'memoria_libre_mb' => rt_numero(isset($body['memoria_libre_mb']) ? $body['memoria_libre_mb'] : null),\r
    'memoria_baja' => rt_numero(isset($body['memoria_baja']) ? $body['memoria_baja'] : null),\r
    'heap_usado_mb' => rt_numero(isset($body['heap_usado_mb']) ? $body['heap_usado_mb'] : null),\r
    'heap_max_mb' => rt_numero(isset($body['heap_max_mb']) ? $body['heap_max_mb'] : null),\r
    'red' => rt_texto(isset($body['red']) ? $body['red'] : '', 20),\r
    'bateria' => rt_numero(isset($body['bateria']) ? $body['bateria'] : null),\r
    'contexto' => rt_contexto(isset($body['contexto']) ? $body['contexto'] : null)\r
);\r
\r
try {\r
    $db = new \\Phppot\\DataSource();\r
\r
    // ---- La cuenta debe existir y estar activa; si tiene llave, la app debe enviarla\r
    try {\r
        $fila = $db->select('SELECT llave_hash, captura_activa FROM cuentas WHERE cuenta = ? AND activa = 1 LIMIT 1', 's', array($cuenta));\r
    } catch (\\mysqli_sql_exception $e) {\r
        // Si la columna "captura_activa" aun no existe (falta sql/40), la captura se considera encendida\r
        if (stripos($e->getMessage(), 'captura_activa') === false) {\r
            throw $e;\r
        }\r
        $fila = $db->select('SELECT llave_hash FROM cuentas WHERE cuenta = ? AND activa = 1 LIMIT 1', 's', array($cuenta));\r
    }\r
    if (empty($fila)) {\r
        rt_responder(3, 'Cuenta desconocida');\r
    }\r
    // Interruptor de captura (pagina Ajustes del panel): en pausa se rechaza y la app descarta el reporte\r
    if (isset($fila[0]['captura_activa']) && (int)$fila[0]['captura_activa'] === 0) {\r
        rt_responder(3, 'Captura en pausa para esta cuenta');\r
    }\r
    $llave_hash = $fila[0]['llave_hash'];\r
    if ($llave_hash !== null && $llave_hash !== '') {\r
        $llave = isset($_SERVER['HTTP_X_APP_KEY']) ? (string)$_SERVER['HTTP_X_APP_KEY'] : '';\r
        if ($llave === '' || !hash_equals(strtolower($llave_hash), hash('sha256', $llave))) {\r
            http_response_code(401);\r
            rt_responder(3, 'Llave invalida');\r
        }\r
    }\r
\r
    // ---- Anti-inundacion: el mismo error del mismo usuario en la misma cuenta se guarda como maximo una vez por minuto\r
    // (un celular en ciclo de cierres mandaria uno cada pocos segundos)\r
    if ($d['huella'] !== '') {\r
        $repetido = $db->select(\r
            'SELECT id FROM errores WHERE cuenta = ? AND usuario = ? AND huella = ? AND tipo = ? ' .\r
            'AND fecha_servidor > (NOW() - INTERVAL 60 SECOND) LIMIT 1',\r
            'ssss',\r
            array($cuenta, $d['usuario'], $d['huella'], $tipo)\r
        );\r
        if (!empty($repetido)) {\r
            // ya hay uno reciente: se da por guardado para que el celular no reintente\r
            rt_responder(1, 'Reporte guardado', array('ultimoId' => $repetido[0]['id']));\r
        }\r
    }\r
\r
    $valores = array(\r
        $cuenta, $d['fecha_dispositivo'], $d['usuario'], $tipo, $d['origen'], $d['excepcion'], $d['mensaje'],\r
        $d['stacktrace'], $d['huella'], $d['pantalla'], $d['breadcrumbs'], $d['app_version'], $d['android'],\r
        $d['sdk'], $d['fabricante'], $d['modelo'], $d['memoria_libre_mb'], $d['memoria_baja'],\r
        $d['heap_usado_mb'], $d['heap_max_mb'], $d['red'], $d['bateria']\r
    );\r
    $columnas = 'cuenta, fecha_dispositivo, usuario, tipo, origen, excepcion, mensaje, stacktrace, huella, ' .\r
        'pantalla, breadcrumbs, app_version, android, sdk, fabricante, modelo, ' .\r
        'memoria_libre_mb, memoria_baja, heap_usado_mb, heap_max_mb, red, bateria';\r
    $tipos = 'sssssssssssssissiiiisi';\r
\r
    // Columnas opcionales (agregadas por sql/30 y sql/40): si alguna aun no existe, el reporte se guarda igual sin ella,\r
    // para poder subir el PHP antes que el SQL.\r
    $opcionales = array('contexto' => $d['contexto'], 'subcuenta' => $subcuenta);\r
    $id = null;\r
    for ($intento = 0; $intento <= count($opcionales); $intento++) {\r
        $cols = $columnas;\r
        $vals = $valores;\r
        $tp = $tipos;\r
        foreach ($opcionales as $col => $val) {\r
            $cols .= ', ' . $col;\r
            $vals[] = $val;\r
            $tp .= 's';\r
        }\r
        try {\r
            $id = $db->insert(\r
                'INSERT INTO errores (' . $cols . ') VALUES (' . implode(',', array_fill(0, count($vals), '?')) . ')',\r
                $tp,\r
                $vals\r
            );\r
            break;\r
        } catch (\\mysqli_sql_exception $e) {\r
            $quitada = false;\r
            foreach (array_keys($opcionales) as $col) {\r
                if (stripos($e->getMessage(), $col) !== false) {\r
                    unset($opcionales[$col]);\r
                    $quitada = true;\r
                    break;\r
                }\r
            }\r
            if (!$quitada) {\r
                throw $e;\r
            }\r
        }\r
    }\r
\r
    // ---- Dispositivos: version y ultimo ingreso de cada celular. Es secundario: si falla, el reporte ya quedo guardado.\r
    if ($d['usuario'] !== '') {\r
        try {\r
            $db->execute(\r
                'INSERT INTO dispositivos (cuenta, usuario, fabricante, modelo, android, app_version) VALUES (?,?,?,?,?,?) ' .\r
                'ON DUPLICATE KEY UPDATE android = VALUES(android), app_version = VALUES(app_version), ultimo_ingreso = NOW()',\r
                'ssssss',\r
                array($cuenta, $d['usuario'], $d['fabricante'], $d['modelo'], $d['android'], $d['app_version'])\r
            );\r
        } catch (\\Throwable $e) {\r
            error_log('RigelTrace: no se pudo actualizar dispositivos: ' . $e->getMessage());\r
        }\r
    }\r
\r
    if ($id) {\r
        rt_responder(1, 'Reporte guardado', array('ultimoId' => $id));\r
    }\r
    rt_responder(2, 'No se pudo guardar');\r
} catch (\\Throwable $e) {\r
    error_log('RigelTrace: error en el receptor: ' . $e->getMessage());\r
    rt_responder(2, 'No se pudo guardar');\r
}\r
`,__vite_glob_0_2=`<?php\r
/**\r
 * RigelTrace - Ajustes: interruptor de captura por cuenta (solo administradores).\r
 *\r
 * "Captura encendida" = las apps de esa cuenta envian reportes. "En pausa" = el receptor los rechaza y la libreria Android 1.2.0\r
 * deja de guardarlos y enviarlos (la consulta al abrir la app, como maximo cada 6 horas). Requiere sql/40_subcuenta_y_config.sql.\r
 */\r
\r
require_once 'auth.php';\r
rt_requerir_admin();\r
\r
require_once 'DataSource.php';\r
require_once 'layout.php';\r
$db = new \\Phppot\\DataSource();\r
\r
if (empty($_SESSION['rt_csrf_panel'])) {\r
    $_SESSION['rt_csrf_panel'] = bin2hex(random_bytes(16));\r
}\r
\r
$tiene_columna = !empty($db->select("SHOW COLUMNS FROM cuentas LIKE 'captura_activa'"));\r
\r
// ---- Dar de alta una cuenta nueva (una app mas que enviara sus errores)\r
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['accion']) && $_POST['accion'] === 'nueva') {\r
    $n_cuenta = isset($_POST['cuenta']) ? strtolower(trim((string)$_POST['cuenta'])) : '';\r
    $n_nombre = isset($_POST['nombre']) ? trim((string)$_POST['nombre']) : '';\r
    $n_paquete = isset($_POST['paquete']) ? trim((string)$_POST['paquete']) : '';\r
    $n_token = isset($_POST['csrf']) ? (string)$_POST['csrf'] : '';\r
    $msg = 'No se pudo crear la cuenta.';\r
    $ok = false;\r
    if (!hash_equals($_SESSION['rt_csrf_panel'], $n_token)) {\r
        $msg = 'La página expiró. Intenta de nuevo.';\r
    } elseif (!preg_match('/^[a-z0-9_-]{2,30}$/', $n_cuenta)) {\r
        $msg = 'El identificador debe tener de 2 a 30 caracteres: minúsculas, números, guion o guion bajo.';\r
    } elseif ($n_nombre === '' || strlen($n_nombre) > 80) {\r
        $msg = 'Escribe el nombre de la app (hasta 80 caracteres).';\r
    } elseif ($n_paquete !== '' && !preg_match('/^[A-Za-z0-9._]{1,120}$/', $n_paquete)) {\r
        $msg = 'El paquete solo puede llevar letras, números, puntos y guion bajo.';\r
    } elseif (!empty($db->select('SELECT cuenta FROM cuentas WHERE cuenta = ? LIMIT 1', 's', array($n_cuenta)))) {\r
        $msg = 'Ya existe una cuenta con ese identificador.';\r
    } else {\r
        $db->execute('INSERT INTO cuentas (cuenta, nombre, paquete) VALUES (?, ?, ?)', 'sss', array($n_cuenta, $n_nombre, $n_paquete !== '' ? $n_paquete : null));\r
        $ok = true;\r
        $msg = 'Cuenta ' . $n_cuenta . ' creada. Ya puede enviar errores: la guía de integración tiene los pasos.';\r
    }\r
    header('Location: ajustes.php?' . http_build_query(array('r' => $ok ? 'creada' : 'error_msg', 'm' => $msg)));\r
    exit;\r
}\r
\r
// ---- Editar el nombre (y el paquete) de una cuenta. El identificador NO se cambia: las apps lo llevan escrito en su manifest.\r
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['accion']) && $_POST['accion'] === 'editar_cuenta') {\r
    $e_cuenta = isset($_POST['cuenta']) ? strtolower(trim((string)$_POST['cuenta'])) : '';\r
    $e_nombre = isset($_POST['nombre']) ? trim((string)$_POST['nombre']) : '';\r
    $e_paquete = isset($_POST['paquete']) ? trim((string)$_POST['paquete']) : '';\r
    $e_token = isset($_POST['csrf']) ? (string)$_POST['csrf'] : '';\r
    $ok = false;\r
    if (!hash_equals($_SESSION['rt_csrf_panel'], $e_token)) {\r
        $msg = 'La página expiró. Intenta de nuevo.';\r
    } elseif ($e_nombre === '' || (function_exists('mb_strlen') ? mb_strlen($e_nombre, 'UTF-8') : strlen($e_nombre)) > 80) {\r
        $msg = 'Escribe el nombre de la app (hasta 80 caracteres).';\r
    } elseif ($e_paquete !== '' && !preg_match('/^[A-Za-z0-9._]{1,120}$/', $e_paquete)) {\r
        $msg = 'El paquete solo puede llevar letras, números, puntos y guion bajo.';\r
    } elseif (empty($db->select('SELECT cuenta FROM cuentas WHERE cuenta = ? LIMIT 1', 's', array($e_cuenta)))) {\r
        $msg = 'No se encontró la cuenta.';\r
    } else {\r
        $db->execute('UPDATE cuentas SET nombre = ?, paquete = ? WHERE cuenta = ?', 'sss', array($e_nombre, $e_paquete !== '' ? $e_paquete : null, $e_cuenta));\r
        $ok = true;\r
        $msg = 'Guardado: ' . $e_nombre . ' (' . $e_cuenta . ').';\r
    }\r
    header('Location: ajustes.php?' . http_build_query(array('r' => $ok ? 'creada' : 'error_msg', 'm' => $msg)));\r
    exit;\r
}\r
\r
// ---- Cambiar el interruptor de una cuenta (PRG: se redirige despues de guardar)\r
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $tiene_columna) {\r
    $p_cuenta = isset($_POST['cuenta']) ? strtolower(trim((string)$_POST['cuenta'])) : '';\r
    $p_valor = (isset($_POST['captura']) && $_POST['captura'] === '1') ? 1 : 0;\r
    $p_token = isset($_POST['csrf']) ? (string)$_POST['csrf'] : '';\r
    $resultado = 'error';\r
    if (hash_equals($_SESSION['rt_csrf_panel'], $p_token) && preg_match('/^[a-z0-9_-]{1,30}$/', $p_cuenta)) {\r
        $existe = $db->select('SELECT cuenta FROM cuentas WHERE cuenta = ? LIMIT 1', 's', array($p_cuenta));\r
        if (!empty($existe)) {\r
            $db->execute('UPDATE cuentas SET captura_activa = ? WHERE cuenta = ?', 'is', array($p_valor, $p_cuenta));\r
            $resultado = $p_valor === 1 ? 'encendida' : 'pausada';\r
        }\r
    }\r
    header('Location: ajustes.php?' . http_build_query(array('r' => $resultado, 'c' => $p_cuenta)));\r
    exit;\r
}\r
\r
$cuentas = $db->select(\r
    $tiene_columna\r
        ? 'SELECT cuenta, nombre, paquete, activa, captura_activa FROM cuentas ORDER BY nombre'\r
        : 'SELECT cuenta, nombre, paquete, activa, 1 AS captura_activa FROM cuentas ORDER BY nombre'\r
);\r
if (empty($cuentas)) { $cuentas = array(); }\r
\r
$aviso = '';\r
$aviso_clase = 'aviso-ok';\r
if (isset($_GET['r'])) {\r
    $c = isset($_GET['c']) ? rt_h($_GET['c']) : '';\r
    if ($_GET['r'] === 'encendida') { $aviso = 'Captura encendida para ' . $c . '.'; }\r
    elseif ($_GET['r'] === 'creada') { $aviso = rt_h(isset($_GET['m']) ? $_GET['m'] : 'Cuenta creada.'); }\r
    elseif ($_GET['r'] === 'error_msg') { $aviso = rt_h(isset($_GET['m']) ? $_GET['m'] : 'No se pudo crear la cuenta.'); $aviso_clase = 'aviso-error'; }\r
    elseif ($_GET['r'] === 'pausada') { $aviso = 'Captura en pausa para ' . $c . '. Las apps lo notan al abrirse (hasta 6 horas) y el servidor ya rechaza sus reportes.'; }\r
    else { $aviso = 'No se pudo guardar el cambio.'; $aviso_clase = 'aviso-error'; }\r
}\r
\r
$en_edicion = null;\r
if (isset($_GET['editar'])) {\r
    foreach ($cuentas as $c) { if ($c['cuenta'] === (string)$_GET['editar']) { $en_edicion = $c; } }\r
}\r
\r
rt_cabecera($db, 'Ajustes', 'ajustes');\r
?>\r
<header class="encabezado">\r
    <div class="titulo-fila"><h1>Ajustes</h1></div>\r
</header>\r
\r
<?php if ($aviso !== '') { ?><div class="aviso <?php echo $aviso_clase; ?>"><?php echo $aviso; ?></div><?php } ?>\r
\r
<?php if ($en_edicion) { ?>\r
<section class="tarjeta pad">\r
    <h3 class="bloque-titulo">Editar la app <?php echo rt_h($en_edicion['cuenta']); ?></h3>\r
    <p class="muted">El identificador (<b class="mono"><?php echo rt_h($en_edicion['cuenta']); ?></b>) no se puede cambiar, porque la app lo lleva escrito en su manifest. El nombre es solo el que se ve en el panel.</p>\r
    <form method="post" action="ajustes.php" class="form-usuario form-fila" autocomplete="off">\r
        <input type="hidden" name="csrf" value="<?php echo rt_h($_SESSION['rt_csrf_panel']); ?>">\r
        <input type="hidden" name="accion" value="editar_cuenta">\r
        <input type="hidden" name="cuenta" value="<?php echo rt_h($en_edicion['cuenta']); ?>">\r
        <label>Nombre de la app<input type="text" name="nombre" required maxlength="80" value="<?php echo rt_h($en_edicion['nombre']); ?>"></label>\r
        <label>Paquete Android <small class="muted">(opcional)</small><input type="text" name="paquete" maxlength="120" value="<?php echo rt_h($en_edicion['paquete']); ?>"></label>\r
        <button type="submit" class="btn btn-primario">Guardar</button>\r
        <a class="btn btn-ghost" href="ajustes.php">Cancelar</a>\r
    </form>\r
</section>\r
<?php } ?>\r
\r
<section class="tarjeta pad">\r
    <h3 class="bloque-titulo">Captura de errores por cuenta</h3>\r
    <p class="muted">Interruptor de emergencia: si una app diera problemas, puedes pausar su captura desde aquí sin publicar una versión nueva.\r
        Con la captura en pausa el servidor rechaza los reportes de esa cuenta, y las apps con la librería 1.2.0 o superior dejan de guardarlos y enviarlos\r
        (lo notan al abrirse, como máximo cada 6 horas). Las apps con la librería 1.1.0 siguen intentando, pero el servidor las descarta.</p>\r
\r
    <?php if (!$tiene_columna) { ?>\r
        <div class="aviso aviso-error">Falta ejecutar <b>sql/40_subcuenta_y_config.sql</b> en la base rigeltrace. Sin eso el interruptor no funciona.</div>\r
    <?php } ?>\r
\r
    <div class="tabla-wrap">\r
        <table class="tabla tabla-chica">\r
            <thead><tr><th>Cuenta</th><th>Paquete</th><th>Captura</th><th></th></tr></thead>\r
            <tbody>\r
            <?php foreach ($cuentas as $c) { $activa = (int)$c['captura_activa'] !== 0; ?>\r
                <tr>\r
                    <td><b><?php echo rt_h($c['nombre']); ?></b> <span class="muted mono">(<?php echo rt_h($c['cuenta']); ?>)</span><?php echo (int)$c['activa'] === 0 ? ' <span class="chip">cuenta desactivada</span>' : ''; ?></td>\r
                    <td class="mono muted"><?php echo rt_h($c['paquete']); ?></td>\r
                    <td><?php echo $activa ? '<span class="chip estado-resuelto">Encendida</span>' : '<span class="chip chip-reaparece">En pausa</span>'; ?></td>\r
                    <td>\r
                        <a class="btn btn-mini" href="ajustes.php?editar=<?php echo urlencode($c['cuenta']); ?>" style="margin-right:6px">Editar</a>\r
                        <?php if ($tiene_columna) { ?>\r
                        <form method="post" action="ajustes.php" style="margin:0;display:inline"\r
                              <?php echo $activa ? 'onsubmit="return confirm(\\'¿Pausar la captura de errores de ' . rt_h(addslashes($c['nombre'])) . '? Mientras esté en pausa no llegarán reportes de esa app.\\');"' : ''; ?>>\r
                            <input type="hidden" name="csrf" value="<?php echo rt_h($_SESSION['rt_csrf_panel']); ?>">\r
                            <input type="hidden" name="cuenta" value="<?php echo rt_h($c['cuenta']); ?>">\r
                            <input type="hidden" name="captura" value="<?php echo $activa ? '0' : '1'; ?>">\r
                            <button type="submit" class="btn <?php echo $activa ? 'btn-ghost' : 'btn-primario'; ?>"><?php echo $activa ? 'Pausar captura' : 'Encender captura'; ?></button>\r
                        </form>\r
                        <?php } ?>\r
                    </td>\r
                </tr>\r
            <?php } ?>\r
            </tbody>\r
        </table>\r
    </div>\r
</section>\r
<section class="tarjeta pad">\r
    <h3 class="bloque-titulo">Nueva cuenta</h3>\r
    <p class="muted">Una cuenta es una app que enviará sus errores a RigelTrace. Créala aquí y sigue la <a href="guia.php">guía de integración</a> en el proyecto de esa app.</p>\r
    <form method="post" action="ajustes.php" class="form-usuario form-fila" autocomplete="off">\r
        <input type="hidden" name="csrf" value="<?php echo rt_h($_SESSION['rt_csrf_panel']); ?>">\r
        <input type="hidden" name="accion" value="nueva">\r
        <label>Identificador <small class="muted">(minúsculas, sin espacios)</small><input type="text" name="cuenta" required maxlength="30" pattern="[a-z0-9_-]{2,30}" placeholder="ej. wilson"></label>\r
        <label>Nombre de la app<input type="text" name="nombre" required maxlength="80" placeholder="ej. Jabonería Wilson"></label>\r
        <label>Paquete Android <small class="muted">(opcional)</small><input type="text" name="paquete" maxlength="120" placeholder="com.ejemplo.app.ventas"></label>\r
        <button type="submit" class="btn btn-primario">Crear cuenta</button>\r
    </form>\r
</section>\r
<?php rt_cierre_main(); ?>\r
</body>\r
</html>\r
`,__vite_glob_0_3=`<?php\r
/**\r
 * RigelTrace - sesion, login y permisos propios (no dependen de el sistema anterior).\r
 *\r
 * Los usuarios viven en la tabla \`panel_usuarios\` (se administran en el modulo Usuarios del panel, solo admin).\r
 * Como respaldo, siguen valiendo los usuarios de config.local.php (clave 'usuarios' => usuario => hash), que entran como administradores:\r
 * asi nunca te quedas fuera del panel si falla la base o aun no hay usuarios creados.\r
 *\r
 * Roles:  admin  = todo (usuarios, ajustes, todas las cuentas)\r
 *         editor = ve sus cuentas y cambia estados / notas de los errores\r
 *         lector = solo ve sus cuentas\r
 * Las cuentas que ve cada editor/lector estan en \`panel_permisos\`.\r
 */\r
\r
// Usuarios del archivo de configuracion: array('usuario' => 'hash password_hash', ...)\r
function rt_usuarios()\r
{\r
    $ruta = __DIR__ . '/config.local.php';\r
    $cfg = file_exists($ruta) ? require $ruta : array();\r
    return (isset($cfg['usuarios']) && is_array($cfg['usuarios'])) ? $cfg['usuarios'] : array();\r
}\r
\r
function rt_https()\r
{\r
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')\r
        || (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https');\r
}\r
\r
// Conexion a la base de RigelTrace (o null si no se puede conectar)\r
function rt_db_auth()\r
{\r
    static $db = false;\r
    if ($db === false) {\r
        try {\r
            require_once __DIR__ . '/DataSource.php';\r
            $db = new \\Phppot\\DataSource();\r
        } catch (\\Throwable $e) {\r
            $db = null;\r
        }\r
    }\r
    return $db;\r
}\r
\r
// Inicia la sesion de RigelTrace: nombre y cookie propios, limitada a esta carpeta (no se mezcla con la de el sistema anterior)\r
function rt_sesion_iniciar()\r
{\r
    if (session_status() === PHP_SESSION_ACTIVE) {\r
        return;\r
    }\r
    $ruta = rtrim(str_replace('\\\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/') . '/';\r
    session_name('rigeltrace_sid');\r
    session_set_cookie_params(array(\r
        'lifetime' => 0,\r
        'path' => $ruta,\r
        'secure' => rt_https(),\r
        'httponly' => true,\r
        'samesite' => 'Lax'\r
    ));\r
    session_start();\r
}\r
\r
// Exige haber iniciado sesion; si no, manda al login. Deja el usuario en $_SESSION['username'] y el rol en $_SESSION['rol'].\r
function rt_requerir_login()\r
{\r
    rt_sesion_iniciar();\r
    $maximo_inactivo = 8 * 3600; // 8 horas sin usar el panel\r
    if (!empty($_SESSION['username']) && isset($_SESSION['rt_ultimo']) && (time() - $_SESSION['rt_ultimo']) < $maximo_inactivo) {\r
        // Un usuario de la base desactivado (o con otro rol) se nota en la siguiente pagina que abra\r
        if (!empty($_SESSION['uid'])) {\r
            $db = rt_db_auth();\r
            if ($db !== null) {\r
                try {\r
                    $f = $db->select('SELECT rol, activo FROM panel_usuarios WHERE id = ? LIMIT 1', 'i', array((int)$_SESSION['uid']));\r
                    if (empty($f) || (int)$f[0]['activo'] !== 1) {\r
                        $_SESSION = array();\r
                        header('Location: login.php');\r
                        exit;\r
                    }\r
                    $_SESSION['rol'] = $f[0]['rol'];\r
                } catch (\\Throwable $e) {\r
                    // si la base no responde se mantiene la sesion\r
                }\r
            }\r
        }\r
        $_SESSION['rt_ultimo'] = time();\r
        return;\r
    }\r
    $_SESSION = array();\r
    header('Location: login.php');\r
    exit;\r
}\r
\r
const RT_CLAVE_MIN = 6;\r
\r
// Deja el nombre de usuario limpio: sin espacios sobrantes (ej. "  Ana   Pérez " -> "Ana Pérez")\r
function rt_normalizar_usuario($u)\r
{\r
    return trim(preg_replace('/\\s+/u', ' ', (string)$u));\r
}\r
\r
// Devuelve '' si el nombre de usuario sirve, o el mensaje de error. Acepta letras (con tildes), numeros, espacios, . _ - @\r
function rt_validar_usuario($u)\r
{\r
    if (!preg_match('/^[\\p{L}\\p{N} ._@-]{3,60}$/u', $u)) {\r
        return 'El usuario debe tener de 3 a 60 caracteres: letras (con tildes), números, espacios, punto, guion, guion bajo o @.';\r
    }\r
    return '';\r
}\r
\r
function rt_validar_clave($c)\r
{\r
    return strlen((string)$c) < RT_CLAVE_MIN ? 'La contraseña debe tener al menos ' . RT_CLAVE_MIN . ' caracteres.' : '';\r
}\r
\r
function rt_rol()\r
{\r
    return isset($_SESSION['rol']) ? (string)$_SESSION['rol'] : 'lector';\r
}\r
\r
function rt_es_admin()\r
{\r
    return rt_rol() === 'admin';\r
}\r
\r
// Puede cambiar estados y notas de los errores\r
function rt_puede_editar()\r
{\r
    return in_array(rt_rol(), array('admin', 'editor'), true);\r
}\r
\r
// Solo administradores (modulo Usuarios y Ajustes)\r
function rt_requerir_admin()\r
{\r
    rt_requerir_login();\r
    if (!rt_es_admin()) {\r
        http_response_code(403);\r
        echo '<!DOCTYPE html><meta charset="utf-8"><title>Sin permiso</title><p style="font-family:sans-serif;padding:30px">No tienes permiso para ver esta p&aacute;gina. <a href="resumen.php">Volver</a></p>';\r
        exit;\r
    }\r
}\r
\r
/**\r
 * Cuentas que puede ver el usuario: null = todas (admin y usuarios del archivo de configuracion);\r
 * si no, la lista (puede ir vacia) de cuentas asignadas en panel_permisos.\r
 */\r
function rt_cuentas_permitidas($db)\r
{\r
    if (rt_es_admin() || empty($_SESSION['uid'])) {\r
        return null;\r
    }\r
    $lista = array();\r
    $filas = $db->select('SELECT cuenta FROM panel_permisos WHERE usuario_id = ?', 'i', array((int)$_SESSION['uid']));\r
    if (!empty($filas)) {\r
        foreach ($filas as $f) { $lista[] = $f['cuenta']; }\r
    }\r
    return $lista;\r
}\r
\r
/**\r
 * Comprueba usuario y clave. Devuelve false, o array('usuario', 'nombre', 'rol', 'uid').\r
 * Primero la tabla panel_usuarios; si el usuario no esta ahi (o la base no responde) se prueba con config.local.php.\r
 */\r
function rt_verificar($usuario, $clave)\r
{\r
    // Si el usuario no existe se compara contra un hash falso para que tarde lo mismo (no revela cuales usuarios existen)\r
    $falso = '$2y$10$zpshYhchyycwD8pcWQjDZuOn.3hGPePx1wYCb56t/Ck0g2zbozhD6';\r
\r
    $db = rt_db_auth();\r
    if ($db !== null) {\r
        try {\r
            $f = $db->select('SELECT id, usuario, nombre, clave_hash, rol, activo FROM panel_usuarios WHERE usuario = ? LIMIT 1', 's', array($usuario));\r
            if (!empty($f)) {\r
                $u = $f[0];\r
                $ok = password_verify($clave, $u['clave_hash']);\r
                if ($ok && (int)$u['activo'] === 1) {\r
                    try {\r
                        $db->execute('UPDATE panel_usuarios SET ultimo_ingreso = NOW() WHERE id = ?', 'i', array((int)$u['id']));\r
                    } catch (\\Throwable $e) {\r
                        // no es importante\r
                    }\r
                    return array('usuario' => $u['usuario'], 'nombre' => $u['nombre'], 'rol' => $u['rol'], 'uid' => (int)$u['id']);\r
                }\r
                return false; // existe en la base: manda la base (clave mala o usuario desactivado)\r
            }\r
        } catch (\\Throwable $e) {\r
            // la tabla aun no existe o la base no responde: se prueba el archivo de configuracion\r
        }\r
    }\r
\r
    $usuarios = rt_usuarios();\r
    $hash = isset($usuarios[$usuario]) ? $usuarios[$usuario] : $falso;\r
    $ok = password_verify($clave, $hash);\r
    if ($ok && isset($usuarios[$usuario])) {\r
        return array('usuario' => $usuario, 'nombre' => $usuario, 'rol' => 'admin', 'uid' => 0);\r
    }\r
    return false;\r
}\r
`,__vite_glob_0_4=`<?php\r
/**\r
 * RigelTrace - Mi cuenta: cada usuario cambia su propio nombre de usuario, nombre para mostrar y contraseña.\r
 * Para cambiar algo se pide la contraseña actual. Los usuarios que solo viven en config.local.php\r
 * (uid 0) no se pueden editar aqui: su clave se cambia en ese archivo.\r
 */\r
\r
require_once 'auth.php';\r
rt_requerir_login();\r
\r
require_once 'DataSource.php';\r
require_once 'layout.php';\r
$db = new \\Phppot\\DataSource();\r
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);\r
\r
if (empty($_SESSION['rt_csrf_panel'])) {\r
    $_SESSION['rt_csrf_panel'] = bin2hex(random_bytes(16));\r
}\r
\r
$mi_uid = isset($_SESSION['uid']) ? (int)$_SESSION['uid'] : 0;\r
\r
function ct_ir($ok, $mensaje)\r
{\r
    header('Location: cuenta.php?' . http_build_query(array(($ok ? 'ok' : 'err') => $mensaje)));\r
    exit;\r
}\r
\r
$yo = null;\r
if ($mi_uid > 0) {\r
    try {\r
        $f = $db->select('SELECT id, usuario, nombre, clave_hash FROM panel_usuarios WHERE id = ? LIMIT 1', 'i', array($mi_uid));\r
        $yo = !empty($f) ? $f[0] : null;\r
    } catch (\\Throwable $e) {\r
        $yo = null;\r
    }\r
}\r
\r
// ---- Tokens para Claude Code (servidor MCP en api/mcp.php). Requiere sql/60_tokens_mcp.sql.\r
const CT_MAX_TOKENS = 10;\r
$accion = isset($_POST['accion']) ? (string)$_POST['accion'] : '';\r
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $yo !== null && ($accion === 'token_crear' || $accion === 'token_revocar')) {\r
    if (!hash_equals($_SESSION['rt_csrf_panel'], isset($_POST['csrf']) ? (string)$_POST['csrf'] : '')) {\r
        ct_ir(false, 'La página expiró. Intenta de nuevo.');\r
    }\r
    try {\r
        if ($accion === 'token_revocar') {\r
            $db->execute('UPDATE panel_tokens SET revocado = 1 WHERE id = ? AND usuario_id = ?', 'ii', array(isset($_POST['id']) ? (int)$_POST['id'] : 0, $mi_uid));\r
            ct_ir(true, 'Token revocado: ya no sirve para conectarse.');\r
        }\r
        $activos = $db->select('SELECT COUNT(*) AS n FROM panel_tokens WHERE usuario_id = ? AND revocado = 0 AND (expira IS NULL OR expira > NOW())', 'i', array($mi_uid));\r
        if (!empty($activos) && (int)$activos[0]['n'] >= CT_MAX_TOKENS) {\r
            ct_ir(false, 'Ya tienes ' . CT_MAX_TOKENS . ' tokens activos. Revoca alguno antes de crear otro.');\r
        }\r
        $t_nombre = isset($_POST['token_nombre']) ? trim((string)$_POST['token_nombre']) : '';\r
        $t_nombre = function_exists('mb_substr') ? mb_substr($t_nombre, 0, 60, 'UTF-8') : substr($t_nombre, 0, 60);\r
        if ($t_nombre === '') { $t_nombre = 'Claude Code'; }\r
        $t_dias = isset($_POST['token_dias']) ? (int)$_POST['token_dias'] : 90;\r
        if (!in_array($t_dias, array(30, 90, 365, 0), true)) { $t_dias = 90; }\r
        $t_escritura = (!empty($_POST['token_escritura']) && rt_puede_editar()) ? 1 : 0;\r
        $nuevo = 'rt_' . bin2hex(random_bytes(20));\r
        $db->insert(\r
            'INSERT INTO panel_tokens (usuario_id, nombre, prefijo, token_hash, escritura, expira) VALUES (?,?,?,?,?, ' . ($t_dias > 0 ? 'DATE_ADD(NOW(), INTERVAL ' . $t_dias . ' DAY)' : 'NULL') . ')',\r
            'isssi', array($mi_uid, $t_nombre, substr($nuevo, 0, 10), hash('sha256', $nuevo), $t_escritura)\r
        );\r
        // Se muestra una sola vez, desde la sesion (nunca en la direccion de la pagina)\r
        $_SESSION['rt_token_nuevo'] = $nuevo;\r
        ct_ir(true, 'Token creado. Cópialo ahora: no se vuelve a mostrar.');\r
    } catch (\\mysqli_sql_exception $e) {\r
        error_log('RigelTrace tokens: ' . $e->getMessage());\r
        ct_ir(false, 'No se pudo guardar el token. ¿Ya se ejecutó sql/60_tokens_mcp.sql en la base?');\r
    }\r
}\r
\r
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $yo !== null) {\r
    $token = isset($_POST['csrf']) ? (string)$_POST['csrf'] : '';\r
    if (!hash_equals($_SESSION['rt_csrf_panel'], $token)) {\r
        ct_ir(false, 'La página expiró. Intenta de nuevo.');\r
    }\r
    $actual = isset($_POST['clave_actual']) ? (string)$_POST['clave_actual'] : '';\r
    if (!password_verify($actual, $yo['clave_hash'])) {\r
        ct_ir(false, 'La contraseña actual no es correcta.');\r
    }\r
    $usuario = isset($_POST['usuario']) ? rt_normalizar_usuario($_POST['usuario']) : $yo['usuario'];\r
    $nombre = isset($_POST['nombre']) ? trim((string)$_POST['nombre']) : '';\r
    $nombre = function_exists('mb_substr') ? mb_substr($nombre, 0, 100, 'UTF-8') : substr($nombre, 0, 100);\r
    $nueva = isset($_POST['clave_nueva']) ? (string)$_POST['clave_nueva'] : '';\r
    $repite = isset($_POST['clave_repite']) ? (string)$_POST['clave_repite'] : '';\r
\r
    if (rt_validar_usuario($usuario) !== '') {\r
        ct_ir(false, rt_validar_usuario($usuario));\r
    }\r
    if ($nueva !== '') {\r
        if (rt_validar_clave($nueva) !== '') { ct_ir(false, rt_validar_clave($nueva)); }\r
        if ($nueva !== $repite) { ct_ir(false, 'La contraseña nueva y su repetición no coinciden.'); }\r
    }\r
    try {\r
        if ($usuario !== $yo['usuario']) {\r
            $repetido = $db->select('SELECT id FROM panel_usuarios WHERE usuario = ? AND id <> ? LIMIT 1', 'si', array($usuario, $mi_uid));\r
            if (!empty($repetido) || isset(rt_usuarios()[$usuario])) {\r
                ct_ir(false, 'Ya existe un usuario con ese nombre.');\r
            }\r
        }\r
        $db->execute('UPDATE panel_usuarios SET usuario = ?, nombre = ? WHERE id = ?', 'ssi', array($usuario, $nombre, $mi_uid));\r
        if ($nueva !== '') {\r
            $db->execute('UPDATE panel_usuarios SET clave_hash = ? WHERE id = ?', 'si', array(password_hash($nueva, PASSWORD_DEFAULT), $mi_uid));\r
        }\r
    } catch (\\mysqli_sql_exception $e) {\r
        error_log('RigelTrace cuenta: ' . $e->getMessage());\r
        ct_ir(false, 'No se pudo guardar. Intenta de nuevo.');\r
    }\r
    $_SESSION['username'] = $usuario;\r
    ct_ir(true, 'Tus datos quedaron actualizados.');\r
}\r
\r
if ($yo !== null) {\r
    // si acaba de cambiar, se muestran los datos nuevos\r
    $yo_usuario = $yo['usuario'];\r
    $yo_nombre = $yo['nombre'];\r
}\r
\r
// Tokens del usuario y, si acaba de crear uno, su valor (una sola vez)\r
$tokens = array();\r
$tokens_disponibles = false;\r
$token_nuevo = '';\r
if ($yo !== null) {\r
    try {\r
        $tokens = (array)$db->select(\r
            'SELECT id, nombre, prefijo, escritura, creado, expira, ultimo_uso, (expira IS NOT NULL AND expira <= NOW()) AS vencido ' .\r
            'FROM panel_tokens WHERE usuario_id = ? AND revocado = 0 ORDER BY id DESC', 'i', array($mi_uid)\r
        );\r
        $tokens_disponibles = true;\r
    } catch (\\Throwable $e) {\r
        $tokens_disponibles = false; // falta sql/60_tokens_mcp.sql\r
    }\r
    if (!empty($_SESSION['rt_token_nuevo'])) {\r
        $token_nuevo = (string)$_SESSION['rt_token_nuevo'];\r
        unset($_SESSION['rt_token_nuevo']);\r
    }\r
}\r
// Direccion del servidor MCP, deducida de donde esta el panel (.../RigelTrace/web/cuenta.php -> .../RigelTrace/api/mcp.php)\r
$url_mcp = (rt_https() ? 'https' : 'http') . '://' . $_SERVER['HTTP_HOST']\r
    . rtrim(str_replace('\\\\', '/', dirname(dirname($_SERVER['SCRIPT_NAME']))), '/') . '/api/mcp.php';\r
\r
rt_cabecera($db, 'Mi cuenta', 'cuenta');\r
?>\r
<header class="encabezado">\r
    <div class="titulo-fila"><h1>Mi cuenta</h1></div>\r
</header>\r
\r
<?php if (isset($_GET['ok'])) { ?><div class="aviso aviso-ok"><?php echo rt_h($_GET['ok']); ?></div><?php } ?>\r
<?php if (isset($_GET['err'])) { ?><div class="aviso aviso-error"><?php echo rt_h($_GET['err']); ?></div><?php } ?>\r
\r
<?php if ($yo === null) { ?>\r
    <section class="tarjeta pad">\r
        <p>Tu usuario (<b><?php echo rt_h($_SESSION['username']); ?></b>) está definido en el archivo <b>config.local.php</b> del servidor, por eso no se puede cambiar desde aquí.\r
        Pídele a un administrador que te cree un usuario en el módulo <b>Usuarios</b>, o cambia la clave en ese archivo.</p>\r
    </section>\r
<?php } else { ?>\r
    <section class="tarjeta pad" style="max-width:560px">\r
        <form method="post" action="cuenta.php" class="form-usuario" autocomplete="off">\r
            <input type="hidden" name="csrf" value="<?php echo rt_h($_SESSION['rt_csrf_panel']); ?>">\r
            <label>Usuario<input type="text" name="usuario" required minlength="3" maxlength="60" value="<?php echo rt_h($yo_usuario); ?>"></label>\r
            <label>Nombre<input type="text" name="nombre" maxlength="100" value="<?php echo rt_h($yo_nombre); ?>" placeholder="Nombre para mostrar"></label>\r
            <label>Contraseña nueva <small class="muted">(déjala vacía si no la quieres cambiar)</small>\r
                <input type="password" name="clave_nueva" minlength="<?php echo RT_CLAVE_MIN; ?>" autocomplete="new-password" placeholder="Mínimo <?php echo RT_CLAVE_MIN; ?> caracteres"></label>\r
            <label>Repite la contraseña nueva\r
                <input type="password" name="clave_repite" autocomplete="new-password"></label>\r
            <label>Contraseña actual <small class="muted">(obligatoria para guardar cualquier cambio)</small>\r
                <input type="password" name="clave_actual" required autocomplete="current-password"></label>\r
            <div class="estado-acciones">\r
                <button type="submit" class="btn btn-primario">Guardar cambios</button>\r
            </div>\r
        </form>\r
    </section>\r
\r
    <section class="tarjeta pad" id="claude-code" style="max-width:860px;margin-top:16px">\r
        <div class="bloque-cab">\r
            <h2 class="bloque-titulo">Conectar con Claude Code <span class="muted small">(opcional)</span></h2>\r
        </div>\r
        <p class="muted small">Si usas <b>Claude Code</b> (VS Code, Android Studio o terminal), puedes conectarlo a RigelTrace: con el proyecto de una app abierto,\r
            Claude consulta los errores de esa app y los investiga con el código delante. También puede integrar la librería en una app nueva.\r
            Claude verá <b>lo mismo que tu usuario</b> (las mismas cuentas), nada más.</p>\r
\r
        <?php if (!$tokens_disponibles) { ?>\r
            <div class="aviso aviso-error">Esta función aún no está activa en el servidor: falta ejecutar <code>sql/60_tokens_mcp.sql</code> en la base.</div>\r
        <?php } else { ?>\r
\r
            <?php if ($token_nuevo !== '') { ?>\r
                <div class="aviso aviso-ok">\r
                    <p style="margin:0 0 8px"><b>Tu token nuevo</b> (cópialo ahora; al salir de esta página no se vuelve a mostrar). Trátalo como una contraseña.</p>\r
                    <p style="margin:0 0 6px">Pega este comando en una terminal de tu PC, <b>una sola vez</b>:</p>\r
                    <div class="bloque-codigo"><button type="button" class="btn btn-mini" data-copiar-bloque="c-mcp">Copiar</button>\r
<pre id="c-mcp">claude mcp add --transport http --scope user rigeltrace <?php echo rt_h($url_mcp); ?> --header "Authorization: Bearer <?php echo rt_h($token_nuevo); ?>"</pre></div>\r
                    <p class="small" style="margin:8px 0 0">Luego abre Claude Code en el proyecto de la app y escribe, por ejemplo: <i>"¿qué errores abiertos tiene esta app en RigelTrace?"</i>.\r
                        Para comprobar la conexión: <code>claude mcp list</code> (o <code>/mcp</code> dentro de Claude Code).</p>\r
                </div>\r
            <?php } ?>\r
\r
            <form method="post" action="cuenta.php#claude-code" class="form-usuario" autocomplete="off" style="max-width:520px">\r
                <input type="hidden" name="csrf" value="<?php echo rt_h($_SESSION['rt_csrf_panel']); ?>">\r
                <input type="hidden" name="accion" value="token_crear">\r
                <label>Nombre del token <small class="muted">(para reconocerlo: "PC de la oficina", "Laptop"...)</small>\r
                    <input type="text" name="token_nombre" maxlength="60" placeholder="Claude Code"></label>\r
                <label>Caduca en\r
                    <select name="token_dias">\r
                        <option value="30">30 días</option>\r
                        <option value="90" selected>90 días</option>\r
                        <option value="365">1 año</option>\r
                        <option value="0">No caduca</option>\r
                    </select></label>\r
                <?php if (rt_puede_editar()) { ?>\r
                    <label class="check"><input type="checkbox" name="token_escritura" value="1"> Permitir que Claude cambie el estado y la nota de los errores <small class="muted">(si no, solo lee)</small></label>\r
                <?php } ?>\r
                <div class="estado-acciones">\r
                    <button type="submit" class="btn btn-primario">Crear token</button>\r
                </div>\r
            </form>\r
\r
            <?php if (!empty($tokens)) { ?>\r
                <div class="tabla-wrap" style="margin-top:16px">\r
                    <table class="tabla tabla-chica">\r
                        <thead><tr><th>Token</th><th>Permiso</th><th>Creado</th><th>Caduca</th><th>Último uso</th><th></th></tr></thead>\r
                        <tbody>\r
                        <?php foreach ($tokens as $tk) { ?>\r
                            <tr class="<?php echo (int)$tk['vencido'] === 1 ? 'inactivo' : ''; ?>">\r
                                <td><b><?php echo rt_h($tk['nombre']); ?></b><br><small class="muted mono"><?php echo rt_h($tk['prefijo']); ?>…</small></td>\r
                                <td><?php echo (int)$tk['escritura'] === 1 ? 'Lee y cambia estados' : 'Solo lectura'; ?></td>\r
                                <td><?php echo rt_h(substr((string)$tk['creado'], 0, 10)); ?></td>\r
                                <td><?php echo $tk['expira'] === null ? 'No caduca' : rt_h(substr((string)$tk['expira'], 0, 10)) . ((int)$tk['vencido'] === 1 ? ' (vencido)' : ''); ?></td>\r
                                <td><?php echo $tk['ultimo_uso'] === null ? '<span class="muted">nunca</span>' : rt_h(substr((string)$tk['ultimo_uso'], 0, 16)); ?></td>\r
                                <td>\r
                                    <form method="post" action="cuenta.php#claude-code" onsubmit="return confirm('¿Revocar este token? Claude Code dejará de conectarse con él.');">\r
                                        <input type="hidden" name="csrf" value="<?php echo rt_h($_SESSION['rt_csrf_panel']); ?>">\r
                                        <input type="hidden" name="accion" value="token_revocar">\r
                                        <input type="hidden" name="id" value="<?php echo (int)$tk['id']; ?>">\r
                                        <button type="submit" class="btn btn-mini">Revocar</button>\r
                                    </form>\r
                                </td>\r
                            </tr>\r
                        <?php } ?>\r
                        </tbody>\r
                    </table>\r
                </div>\r
            <?php } ?>\r
            <p class="muted small" style="margin-top:14px">Si un token se pierde o cambias de PC, revócalo aquí y crea otro. Para quitar la conexión en tu PC: <code>claude mcp remove rigeltrace</code>.</p>\r
        <?php } ?>\r
    </section>\r
<?php } ?>\r
<?php rt_cierre_main(); ?>\r
</body>\r
</html>\r
`,__vite_glob_0_5=`<?php\r
use Phppot\\DataSource;\r
\r
require_once 'auth.php';\r
rt_requerir_login(); // login propio de RigelTrace (ver auth.php); deja el usuario en $_SESSION['username']\r
\r
require_once 'DataSource.php';\r
$db = new DataSource();\r
require_once 'ficha.php';\r
require_once 'layout.php';\r
if (empty($_SESSION['rt_csrf_panel'])) {\r
    $_SESSION['rt_csrf_panel'] = bin2hex(random_bytes(16));\r
}\r
\r
define('ERR_POR_PAGINA', 50);\r
define('ERR_GRUPOS_POR_PAGINA', 25);\r
\r
function err_h($texto)\r
{\r
    return htmlspecialchars((string)$texto, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');\r
}\r
\r
function err_badge($tipo)\r
{\r
    if ($tipo === 'CRASH') { return 'badge-crash'; }\r
    if ($tipo === 'TECLADO') { return 'badge-teclado'; }\r
    if ($tipo === 'ANR') { return 'badge-anr'; }\r
    if ($tipo === 'SALIDA') { return 'badge-salida'; }\r
    return 'badge-capturado';\r
}\r
\r
function err_etiqueta($tipo)\r
{\r
    if ($tipo === 'CRASH') { return 'Cierre'; }\r
    if ($tipo === 'TECLADO') { return 'Teclado'; }\r
    if ($tipo === 'ANR') { return 'ANR'; }\r
    if ($tipo === 'SALIDA') { return 'Cierre sistema'; }\r
    return 'Capturado';\r
}\r
\r
// Primera linea de la pila que es codigo de la app (com.ejemplo...): para ir directo al archivo y la linea\r
function err_primer_punto_app($stack)\r
{\r
    if (preg_match('/at\\s+(com\\.ejemplo\\.app\\.[^\\s(]+)\\(([^)]+)\\)/', (string)$stack, $m)) {\r
        return $m[1] . ' (' . $m[2] . ')';\r
    }\r
    return '';\r
}\r
\r
// Sugerencias para el equipo de desarrollo segun el tipo de error. Devuelve una lista de textos (puede ir vacia).\r
function err_sugerencias($e)\r
{\r
    $exc = (string)$e['excepcion'];\r
    $msg = (string)$e['mensaje'];\r
    $stack = (string)$e['stacktrace'];\r
    $tipo = (string)$e['tipo'];\r
    $origen = (string)$e['origen'];\r
    $todo = $exc . ' ' . $msg . ' ' . $stack . ' ' . $origen;\r
    $s = array();\r
    $tiene = function ($texto) use ($todo) { return stripos($todo, $texto) !== false; };\r
\r
    // --- Datos del PDV mal cargados\r
    if ($exc === 'COORDENADAS_INVALIDAS') {\r
        $codigo = preg_match('/PDV\\s+(\\S+?):/', $msg, $m) ? $m[1] : '';\r
        $s[] = 'Corregir en la base (rutero / tabla de PDV)' . ($codigo !== '' ? ' el punto ' . $codigo : ' el punto indicado') . ': distancia, latitud y longitud deben ser números con un solo punto decimal (ej. -0.180653). Casos típicos: dos puntos o dos comas, coma como decimal, espacios, texto, campo vacío o NULL.';\r
        $s[] = 'Después de corregir, el mercaderista debe usar "Actualizar PDVS/PRODUCTOS" en la app para bajar el dato corregido.';\r
    }\r
    if ($tiene('NumberFormatException')) {\r
        $s[] = 'Un texto no numérico se convirtió con parseDouble/parseInt/valueOf. Revisar el dato de origen (base o respuesta del servidor): vacío, con coma decimal, doble punto o letras. El valor aparece en el mensaje del error.';\r
    }\r
\r
    if ($tiene('NumberFormatException') && ($tiene('MenuActivity.onCreate') || $tiene('MapsFragment') || $tiene('MapsActivity'))) {\r
        $s[] = 'Muy probable: un punto de venta con distancia/latitud/longitud mal cargadas (versiones anteriores a la validación de coordenadas, que cerraban la app). Pedir al usuario el punto al que entraba y corregirlo en la base; las versiones nuevas ya avisan con el código del PDV (error COORDENADAS_INVALIDAS).';\r
    }\r
\r
    // --- Nulos, índices, tipos\r
    if ($tiene('NullPointerException')) {\r
        $s[] = 'Algo era null en la línea indicada. Casos frecuentes: pantalla/fragmento restaurado por el sistema tras cerrar la app en segundo plano (variables que solo se llenan en el constructor), fila que no existe en la base local (falta sincronizar) o respuesta del servidor sin ese campo.';\r
    }\r
    if ($tiene('CursorIndexOutOfBounds') || $tiene('IndexOutOfBoundsException') || $tiene('ArrayIndexOutOfBounds')) {\r
        $s[] = 'Se pidió una posición/columna que no existe. Si viene de un Cursor: revisar que la PROJECTION (Projection.java) y los índices COLUMNA_* (Utilidades*.java) coincidan en orden y cantidad, y que la base local tenga la columna (DatabaseHelper.onOpen / DATABASE_NAME).';\r
    }\r
    if ($tiene('ClassCastException')) {\r
        $s[] = 'Conversión de tipo inválida: revisar el tipo real del objeto en la línea indicada (p. ej. un id de vista que ahora es otro tipo de componente).';\r
    }\r
    if ($tiene('IllegalStateException') && ($tiene('Fragment') || $tiene('FragmentManager'))) {\r
        $s[] = 'Operación sobre un fragmento en mal momento del ciclo de vida (después de onSaveInstanceState o con la Activity cerrada). Revisar commit() vs commitAllowingStateLoss() y los chequeos isAdded()/isFinishing().';\r
    }\r
    if ($tiene('BadTokenException') || $tiene('WindowLeaked') || $tiene('Unable to add window')) {\r
        $s[] = 'Se mostró un diálogo con la pantalla ya cerrada. Validar isFinishing()/isDestroyed() antes de dialog.show().';\r
    }\r
    if ($tiene('NetworkOnMainThreadException')) {\r
        $s[] = 'Llamada de red en el hilo principal: moverla a un hilo secundario (o usar Volley).';\r
    }\r
\r
    // --- Base de datos local\r
    if ($tiene('no such column') || $tiene('no such table') || $tiene('has no column named')) {\r
        $s[] = 'La base local del celular no tiene esa columna/tabla: revisar DatabaseHelper (onCreate y los ALTER de onOpen) y si hay que cambiar DATABASE_NAME. Mientras tanto el usuario puede probar "Actualizar PDVS/PRODUCTOS".';\r
    }\r
    if ($tiene('database is locked')) {\r
        $s[] = 'Dos conexiones escribiendo a la vez en la base local: revisar escrituras simultáneas (sincronización + pantalla) y usar transacciones.';\r
    }\r
    if ($tiene('disk is full') || $tiene('SQLiteFullException') || $tiene('ENOSPC')) {\r
        $s[] = 'El celular no tiene espacio libre. Pedir al usuario liberar almacenamiento; considerar limpiar fotos/registros ya enviados.';\r
    }\r
    if ($tiene('SQLiteException') || $tiene('SQLiteConstraintException')) {\r
        $s[] = 'Error de base local: revisar la consulta/inserción de la línea indicada (columnas, valores NOT NULL, UNIQUE de ID_REMOTA).';\r
    }\r
\r
    // --- Memoria, permisos, servicios\r
    if ($tiene('OutOfMemoryError')) {\r
        $s[] = 'Sin memoria: casi siempre imágenes/fotos grandes o Base64 en memoria. Reducir tamaño (inSampleSize / compresión) y no cargar listas de fotos completas.';\r
    }\r
    if ($tiene('SecurityException')) {\r
        $s[] = 'Permiso denegado: revisar el AndroidManifest y que el usuario haya concedido el permiso (ubicación, cámara, notificaciones). En Android 14+ los servicios en primer plano requieren foregroundServiceType y su permiso.';\r
    }\r
    if ($tiene('ForegroundServiceStartNotAllowedException') || $tiene('startForegroundService')) {\r
        $s[] = 'Android no permite iniciar el servicio en primer plano desde segundo plano (Android 12+). Revisar desde dónde se llama a LocationService.';\r
        if ($tiene('LocationService')) {\r
            $s[] = 'Patrón típico: el fabricante cierra el proceso del servicio de ubicación (aparece como "Cierre por el sistema – SENAL" del proceso :location) y el sistema lo reinicia en segundo plano (START_STICKY o la alarma de onTaskRemoved), donde ya no puede pasar a primer plano. Desde la versión que lo captura, el servicio se detiene sin cerrar la app y se vuelve a iniciar cuando el usuario abre la app. Para evitar los cierres de fondo: que el usuario excluya la app del ahorro de batería.';\r
        }\r
    }\r
    if ($tiene('CameraX') || $tiene('bindToLifecycle') || $tiene('ImageCapture') || $tiene('CameraActivity')) {\r
        $s[] = 'Fallo de cámara: revisar CameraActivity (bindToLifecycle con VideoCapture no es compatible con algunos equipos) y los permisos de cámara.';\r
    }\r
    if ($tiene('FileUriExposedException') || $tiene('EACCES') || $tiene('Permission denied')) {\r
        $s[] = 'Acceso a archivo no permitido: usar FileProvider/Uri de contenido y revisar permisos de almacenamiento.';\r
    }\r
    if ($tiene('NoClassDefFoundError') || $tiene('ClassNotFoundException')) {\r
        $s[] = 'Falta una clase en ese equipo: normalmente una librería que exige una versión más nueva de Android, o un problema de instalación/ofuscación. Probar en ese modelo y revisar minSdk de las dependencias.';\r
    }\r
    if ($tiene('UnsatisfiedLinkError')) {\r
        $s[] = 'Librería nativa no disponible para ese procesador (p. ej. equipo de 32 bits). Revisar los abiFilters del build.';\r
    }\r
    if ($tiene('StackOverflowError')) {\r
        $s[] = 'Recursión infinita: revisar el método repetido en la pila.';\r
    }\r
\r
    // --- Servidor / sincronización\r
    if ($tiene('VolleyParseError') || $tiene('ParseError') || $tiene('JSONException')) {\r
        $s[] = 'La respuesta del servidor no tiene el formato esperado (no es JSON o falta una clave). Probar el endpoint indicado en el navegador/Postman y revisar el log de PHP: un error de PHP devuelve HTML en lugar de JSON.';\r
    }\r
    if ($tiene('VolleyServerError') || preg_match('/HTTP\\s+5\\d\\d/', $todo)) {\r
        $s[] = 'Error 5xx del servidor: revisar el log de PHP/Azure del endpoint de la petición indicada (sintaxis, conexión a base, tabla o columna faltante).';\r
    }\r
    if (preg_match('/HTTP\\s+404/', $todo)) {\r
        $s[] = 'El endpoint no existe (404): revisar la URL en Constantes.java y que el archivo PHP esté subido al servidor.';\r
    }\r
    if ($tiene('VolleyAuthFailureError') || preg_match('/HTTP\\s+40[13]/', $todo)) {\r
        $s[] = 'El servidor rechazó la petición (401/403): revisar credenciales/permisos del endpoint.';\r
    }\r
    if ($tiene('OperationApplicationException') || $tiene('RemoteException')) {\r
        $s[] = 'Falló el guardado de un lote de la sincronización en la base local: revisar el Provider (applyBatch) y los valores que se insertan en la línea indicada.';\r
    }\r
    if (strpos($origen, 'SyncAdapter') !== false && !preg_match('/Volley|HTTP/', $exc . $msg)) {\r
        $s[] = 'Fallo durante la sincronización: el origen indica el método y la línea del SyncAdapter donde se atrapó el error.';\r
    }\r
    if ($tiene('UnknownHostException') || $tiene('Unable to resolve host')) {\r
        $s[] = 'No se pudo resolver el servidor (sin internet o DNS). Si es esporádico es normal en campo; si es de un usuario siempre, revisar su red/datos.';\r
    }\r
    if ($tiene('SocketTimeoutException')) {\r
        $s[] = 'Red lenta o servidor demorado: revisar el tiempo de espera de la petición y el peso de la respuesta.';\r
    }\r
\r
    // --- ANR y cierres del sistema\r
    if ($tipo === 'ANR') {\r
        if ($tiene('SQLite') || $tiene('applyBatch') || $tiene('ContentResolver')) {\r
            $s[] = 'Trabajo pesado de base local en el hilo de la pantalla. Mover a un hilo secundario y/o agrupar en transacciones (Provider.applyBatch ya usa una).';\r
        } else {\r
            $s[] = 'La pantalla se congeló. Buscar en la pila, desde arriba, el primer método propio de la app: ahí está el trabajo que bloquea el hilo principal (red, base, bucles, imágenes).';\r
        }\r
    }\r
    if ($tipo === 'SALIDA') {\r
        if ($tiene('POCA MEMORIA')) {\r
            $s[] = 'El sistema cerró la app por poca memoria: equipo con poca RAM o demasiadas apps abiertas. Revisar uso de imágenes y servicios.';\r
        }\r
        if ($tiene('SIN REGISTRO')) {\r
            $s[] = 'Hubo un cierre por excepción que el capturador no alcanzó a guardar (probablemente al abrir la app). Confirmar que el usuario tiene la versión con capturador (versión de la app) y pedirle "Ver resumen" de la ventana de error del sistema.';\r
        }\r
        if ($tiene('CIERRE NATIVO')) {\r
            $s[] = 'Fallo en código nativo (mapa, cámara, PDF, librería): probar en ese modelo/Android y revisar actualizaciones de la librería.';\r
        }\r
        if ($tiene('SENAL') && $tiene(':location')) {\r
            $s[] = 'Se cerró el SERVICIO DE UBICACIÓN (rastreo), no la pantalla de la app. Lo cierra el sistema/fabricante (HONOR, Xiaomi, ZTE…) por el ahorro de batería, no por falta de memoria. En el detalle se indica si la app tiene la exención del ahorro de batería: si dice "SIN exención", pedir al usuario permitir la ejecución en segundo plano (Ajustes → Batería → Inicio de aplicaciones → Ventas → administrar manualmente y permitir). Las versiones nuevas se lo piden con el diálogo del sistema.';\r
        }\r
        if ($tiene('SENAL')) {\r
            $s[] = 'El sistema (o el fabricante, p. ej. ahorro de batería de Xiaomi/ZTE) cerró la app. Pedir desactivar la optimización de batería para la app.';\r
        }\r
    }\r
\r
    // --- Teclado\r
    if ($tipo === 'TECLADO') {\r
        if (preg_match('/ListView#lvSKUCode -> ListView#lvSKUCode/', $stack)) {\r
            $s[] = 'La lista le quita y devuelve el foco al campo (rebote). Debe estar usando FocusSafeListView en activity_flooring.xml; si ve esto en una versión que ya lo tiene, revisar que el layout lo use.';\r
        }\r
        if ($tiene('clase=TEXT')) {\r
            $s[] = 'Hay un campo que pide teclado de texto en lugar de numérico: revisar su inputType en el layout.';\r
        }\r
        if (preg_match('/REINICIO/', $stack)) {\r
            $s[] = 'El teclado se reinició sobre el mismo campo: buscar en la línea de tiempo qué cambió justo antes (foco, PIDE_LAYOUT, cambios de visibilidad).';\r
        }\r
    }\r
\r
    return array_values(array_unique($s));\r
}\r
\r
// ---- Filtros (todos opcionales)\r
$f_q = isset($_GET['q']) ? trim($_GET['q']) : '';\r
$f_usuario = isset($_GET['usuario']) ? trim($_GET['usuario']) : '';\r
$f_desde = isset($_GET['desde']) ? $_GET['desde'] : '';\r
$f_hasta = isset($_GET['hasta']) ? $_GET['hasta'] : '';\r
$f_tipo = isset($_GET['tipo']) ? $_GET['tipo'] : '';\r
$f_huella = isset($_GET['huella']) ? $_GET['huella'] : '';\r
$f_version = isset($_GET['version']) ? trim($_GET['version']) : '';\r
$f_vista = (isset($_GET['vista']) && $_GET['vista'] === 'eventos') ? 'eventos' : 'issues';\r
$pagina = isset($_GET['pagina']) ? (int)$_GET['pagina'] : 1;\r
\r
if (!preg_match('/^\\d{4}-\\d{2}-\\d{2}$/', $f_desde)) { $f_desde = ''; }\r
if (!preg_match('/^\\d{4}-\\d{2}-\\d{2}$/', $f_hasta)) { $f_hasta = ''; }\r
if (!in_array($f_tipo, array('CRASH', 'CAPTURADO', 'TECLADO', 'ANR', 'SALIDA'))) { $f_tipo = ''; }\r
if (!preg_match('/^[0-9a-f]{1,32}$/', $f_huella)) { $f_huella = ''; }\r
$f_estado = isset($_GET['estado']) ? $_GET['estado'] : '';\r
if (!in_array($f_estado, array('abiertos', 'nuevo', 'en_revision', 'resuelto', 'ignorado'))) { $f_estado = ''; }\r
$f_evento = isset($_GET['evento']) ? (int)$_GET['evento'] : 0;\r
\r
// Cuentas (apps) registradas: cuenta => nombre para mostrar\r
$cuentas = array();\r
$filas_cuentas = $db->select("SELECT cuenta, nombre FROM cuentas WHERE activa = 1 ORDER BY nombre");\r
if (!empty($filas_cuentas)) {\r
    $cuentas_perm = rt_cuentas_permitidas($db); // null = todas; si no, solo las asignadas al usuario\r
    foreach ($filas_cuentas as $fc) {\r
        if ($cuentas_perm === null || in_array($fc['cuenta'], $cuentas_perm, true)) { $cuentas[$fc['cuenta']] = $fc['nombre']; }\r
    }\r
}\r
$f_cuenta = isset($_GET['cuenta']) ? strtolower(trim($_GET['cuenta'])) : '';\r
if (!isset($cuentas[$f_cuenta])) { $f_cuenta = ''; }\r
\r
// Subcuenta (ej. el cliente dentro de Capacitación): columna agregada por sql/40_subcuenta_y_config.sql; sin ella el filtro no se muestra\r
$tiene_subcuenta = !empty($db->select("SHOW COLUMNS FROM errores LIKE 'subcuenta'"));\r
$f_subcuenta = ($tiene_subcuenta && isset($_GET['subcuenta'])) ? trim($_GET['subcuenta']) : '';\r
if (strlen($f_subcuenta) > 80) { $f_subcuenta = ''; }\r
$subcuentas = array();\r
if ($tiene_subcuenta) {\r
    $filas_sub = $f_cuenta !== ''\r
        ? $db->select("SELECT DISTINCT subcuenta FROM errores WHERE cuenta = ? AND subcuenta <> '' ORDER BY subcuenta", 's', array($f_cuenta))\r
        : $db->select("SELECT DISTINCT subcuenta FROM errores WHERE subcuenta <> '' ORDER BY subcuenta");\r
    if (!empty($filas_sub)) {\r
        foreach ($filas_sub as $fs) { $subcuentas[] = $fs['subcuenta']; }\r
    }\r
}\r
\r
// Con una huella elegida se ve el detalle de ese error (sus reportes); si no, la lista de errores agrupados o el feed de eventos\r
$modo = ($f_huella !== '') ? 'detalle' : $f_vista;\r
\r
// Direccion de esta pagina conservando los filtros (y, si se pide, otros parametros como la pagina)\r
function err_url($extra = array())\r
{\r
    global $f_q, $f_usuario, $f_desde, $f_hasta, $f_tipo, $f_huella, $f_version, $f_vista, $f_cuenta, $f_subcuenta, $f_estado;\r
    $q = array('q' => $f_q, 'usuario' => $f_usuario, 'desde' => $f_desde, 'hasta' => $f_hasta, 'tipo' => $f_tipo,\r
        'huella' => $f_huella, 'version' => $f_version, 'cuenta' => $f_cuenta, 'subcuenta' => $f_subcuenta, 'estado' => $f_estado, 'vista' => ($f_vista === 'eventos' ? 'eventos' : ''));\r
    $q = array_merge($q, $extra);\r
    $q = array_filter($q, function ($v) { return $v !== '' && $v !== null; });\r
    return 'errores_app.php' . (count($q) ? '?' . http_build_query($q) : '');\r
}\r
\r
// Corta un texto al largo maximo (en caracteres)\r
function err_cortar($texto, $max)\r
{\r
    $texto = (string)$texto;\r
    return function_exists('mb_substr') ? mb_substr($texto, 0, $max, 'UTF-8') : substr($texto, 0, $max);\r
}\r
\r
// ---- Guardar el estado de un error (formulario de la ficha)\r
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['accion']) && $_POST['accion'] === 'estado') {\r
    $p_cuenta = isset($_POST['cuenta']) ? strtolower(trim($_POST['cuenta'])) : '';\r
    $p_huella = isset($_POST['huella']) ? (string)$_POST['huella'] : '';\r
    $p_estado = isset($_POST['estado']) ? (string)$_POST['estado'] : '';\r
    $p_token = isset($_POST['csrf']) ? (string)$_POST['csrf'] : '';\r
    $estados_validos = ficha_estados();\r
    $guardado = false;\r
    if (rt_puede_editar() && hash_equals($_SESSION['rt_csrf_panel'], $p_token) && isset($cuentas[$p_cuenta])\r
        && preg_match('/^[0-9a-f]{1,32}$/', $p_huella) && isset($estados_validos[$p_estado])) {\r
        $p_version = $p_estado === 'resuelto' ? err_cortar(trim(isset($_POST['resuelto_en_version']) ? (string)$_POST['resuelto_en_version'] : ''), 40) : '';\r
        $p_resp = err_cortar(trim(isset($_POST['responsable']) ? (string)$_POST['responsable'] : ''), 60);\r
        $p_nota = err_cortar(trim(isset($_POST['nota']) ? (string)$_POST['nota'] : ''), 2000);\r
        $p_version = $p_version !== '' ? $p_version : null;\r
        $p_resp = $p_resp !== '' ? $p_resp : null;\r
        $p_nota = $p_nota !== '' ? $p_nota : null;\r
        // Las columnas responsable / actualizado_por las agrega sql/30_contexto_y_estados.sql; si aun no se ejecuto, se guarda sin ellas\r
        $col = $db->select("SHOW COLUMNS FROM error_estados LIKE 'actualizado_por'");\r
        if (!empty($col)) {\r
            $guardado = $db->update(\r
                "INSERT INTO error_estados (cuenta, huella, estado, resuelto_en_version, responsable, nota, actualizado_por) VALUES (?,?,?,?,?,?,?) " .\r
                "ON DUPLICATE KEY UPDATE estado = VALUES(estado), resuelto_en_version = VALUES(resuelto_en_version), " .\r
                "responsable = VALUES(responsable), nota = VALUES(nota), actualizado_por = VALUES(actualizado_por)",\r
                'sssssss',\r
                array($p_cuenta, $p_huella, $p_estado, $p_version, $p_resp, $p_nota, (string)$_SESSION['username'])\r
            );\r
        } else {\r
            $guardado = $db->update(\r
                "INSERT INTO error_estados (cuenta, huella, estado, resuelto_en_version, nota) VALUES (?,?,?,?,?) " .\r
                "ON DUPLICATE KEY UPDATE estado = VALUES(estado), resuelto_en_version = VALUES(resuelto_en_version), nota = VALUES(nota)",\r
                'sssss',\r
                array($p_cuenta, $p_huella, $p_estado, $p_version, $p_nota)\r
            );\r
        }\r
    }\r
    header('Location: ' . err_url(array('huella' => $p_huella, 'cuenta' => $p_cuenta, $guardado ? 'guardado' : 'error_guardar' => 1)));\r
    exit;\r
}\r
\r
// ---- "Nuevos": se resaltan los reportes que no se han marcado como vistos (se recuerda en cookies de este navegador):\r
//   - errores_visto_*  = todo lo que tenga id menor o igual a este numero ya se considera visto ("Marcar todo como visto")\r
//   - errores_extra_*  = lista de ids vistos de forma individual (boton "Visto" de cada reporte), se limpia al marcar todo\r
$cookie_visto = 'errores_visto_' . md5($_SESSION['username']);\r
$cookie_extra = 'errores_extra_' . md5($_SESSION['username']);\r
\r
$vistos_extra = array();\r
if (isset($_COOKIE[$cookie_extra])) {\r
    foreach (explode(',', (string)$_COOKIE[$cookie_extra]) as $pieza) {\r
        $numero = (int)$pieza;\r
        if ($numero > 0) {\r
            $vistos_extra[$numero] = $numero;\r
        }\r
    }\r
}\r
\r
if (isset($_GET['marcar_vistos'])) {\r
    $mayor = $db->select("SELECT MAX(id) AS m FROM errores");\r
    $id_mayor = (!empty($mayor) && $mayor[0]['m'] !== null) ? (int)$mayor[0]['m'] : 0;\r
    setcookie($cookie_visto, (string)$id_mayor, time() + 365 * 24 * 3600, '/');\r
    setcookie($cookie_extra, '', time() - 3600, '/'); // ya no hacen falta: todo lo anterior queda visto\r
    header('Location: ' . err_url());\r
    exit;\r
}\r
\r
// Marca UN reporte como visto (desde el boton de cada reporte; con ajax=1 responde sin recargar la pagina)\r
if (isset($_GET['marcar_visto'])) {\r
    $id_visto = (int)$_GET['marcar_visto'];\r
    if ($id_visto > 0) {\r
        $vistos_extra[$id_visto] = $id_visto;\r
        $lista = array_values($vistos_extra);\r
        sort($lista);\r
        $lista = array_slice($lista, -300); // limite para que la cookie no crezca sin fin\r
        setcookie($cookie_extra, implode(',', $lista), time() + 365 * 24 * 3600, '/');\r
    }\r
    if (isset($_GET['ajax'])) {\r
        http_response_code(204);\r
        exit;\r
    }\r
    header('Location: ' . err_url(array('pagina' => isset($_GET['pagina']) ? (int)$_GET['pagina'] : 1)));\r
    exit;\r
}\r
$visto_id = isset($_COOKIE[$cookie_visto]) ? (int)$_COOKIE[$cookie_visto] : 0;\r
\r
// Condicion SQL de "nuevo": id mayor al ultimo visto y que no este en la lista de vistos individuales\r
$excluir_sql = empty($vistos_extra) ? '' : ' AND id NOT IN (' . implode(',', array_map('intval', $vistos_extra)) . ')';\r
$expr_nuevo = '(id > ' . (int)$visto_id . $excluir_sql . ')';\r
\r
// ---- Ficha de un error: se cargan sus datos (la cuenta se toma del enlace o, si falta, del reporte mas reciente con esa huella)\r
$ficha = null;\r
if ($modo === 'detalle') {\r
    $cuenta_ficha = $f_cuenta;\r
    if ($cuenta_ficha === '') {\r
        $r = $db->select("SELECT cuenta FROM errores WHERE huella = ? ORDER BY id DESC LIMIT 1", 's', array($f_huella));\r
        $cuenta_ficha = !empty($r) ? $r[0]['cuenta'] : '';\r
    }\r
    // una cuenta que el usuario no puede ver se trata como "no encontrado"\r
    $ficha = ($cuenta_ficha !== '' && isset($cuentas[$cuenta_ficha])) ? ficha_cargar($db, $cuenta_ficha, $f_huella, $f_evento) : array('grupo' => null);\r
    if (isset($cuentas[$cuenta_ficha])) { $f_cuenta = $cuenta_ficha; }\r
}\r
\r
$condiciones = array('1=1');$tipos = '';\r
$valores = array();\r
// el usuario solo ve las cuentas que tiene asignadas (el admin ve todas)\r
list($sql_perm, $tipos_perm, $valores_perm) = rt_sql_cuentas($db, 'cuenta');\r
if ($sql_perm !== '') {\r
    $condiciones[] = $sql_perm;\r
    $tipos .= $tipos_perm;\r
    foreach ($valores_perm as $vp) { $valores[] = $vp; }\r
}\r
if ($f_q !== '') {\r
    $condiciones[] = '(excepcion LIKE ? OR mensaje LIKE ? OR pantalla LIKE ? OR origen LIKE ? OR stacktrace LIKE ?)';\r
    $tipos .= 'sssss';\r
    $comodin = '%' . addcslashes($f_q, '%_\\\\') . '%';\r
    for ($i = 0; $i < 5; $i++) { $valores[] = $comodin; }\r
}\r
if ($f_cuenta !== '') {\r
    $condiciones[] = 'cuenta = ?';\r
    $tipos .= 's';\r
    $valores[] = $f_cuenta;\r
}\r
if ($f_subcuenta !== '') {\r
    $condiciones[] = 'subcuenta = ?';\r
    $tipos .= 's';\r
    $valores[] = $f_subcuenta;\r
}\r
if ($f_usuario !== '') {\r
    $condiciones[] = 'usuario LIKE ?';\r
    $tipos .= 's';\r
    $valores[] = '%' . $f_usuario . '%';\r
}\r
if ($f_desde !== '') {\r
    $condiciones[] = 'fecha_dispositivo >= ?';\r
    $tipos .= 's';\r
    $valores[] = $f_desde . ' 00:00:00';\r
}\r
if ($f_hasta !== '') {\r
    $condiciones[] = 'fecha_dispositivo <= ?';\r
    $tipos .= 's';\r
    $valores[] = $f_hasta . ' 23:59:59';\r
}\r
if ($f_tipo !== '') {\r
    $condiciones[] = 'tipo = ?';\r
    $tipos .= 's';\r
    $valores[] = $f_tipo;\r
}\r
if ($f_huella !== '') {\r
    $condiciones[] = 'huella = ?';\r
    $tipos .= 's';\r
    $valores[] = $f_huella;\r
}\r
if ($f_version !== '') {\r
    $condiciones[] = 'app_version LIKE ?';\r
    $tipos .= 's';\r
    $valores[] = '%' . $f_version . '%';\r
}\r
if ($f_estado === 'nuevo') {\r
    $condiciones[] = "NOT EXISTS (SELECT 1 FROM error_estados x WHERE x.cuenta = errores.cuenta AND x.huella = errores.huella AND x.estado <> 'nuevo')";\r
} elseif ($f_estado === 'abiertos') {\r
    $condiciones[] = "NOT EXISTS (SELECT 1 FROM error_estados x WHERE x.cuenta = errores.cuenta AND x.huella = errores.huella AND x.estado IN ('resuelto', 'ignorado'))";\r
} elseif ($f_estado !== '') {\r
    $condiciones[] = "EXISTS (SELECT 1 FROM error_estados x WHERE x.cuenta = errores.cuenta AND x.huella = errores.huella AND x.estado = ?)";\r
    $tipos .= 's';\r
    $valores[] = $f_estado;\r
}\r
$donde = implode(' AND ', $condiciones);\r
// Cuantos reportes nuevos hay en total (sin filtros)\r
if ($f_cuenta !== '') {\r
    $cuenta_nuevos = $db->select("SELECT COUNT(*) AS n FROM errores WHERE cuenta = ? AND " . $expr_nuevo, 's', array($f_cuenta));\r
} elseif ($sql_perm !== '') {\r
    $cuenta_nuevos = $db->select("SELECT COUNT(*) AS n FROM errores WHERE $sql_perm AND " . $expr_nuevo, $tipos_perm, $valores_perm);\r
} else {\r
    $cuenta_nuevos = $db->select("SELECT COUNT(*) AS n FROM errores WHERE " . $expr_nuevo);\r
}\r
$total_nuevos = !empty($cuenta_nuevos) ? (int)$cuenta_nuevos[0]['n'] : 0;\r
\r
$grupos = array();\r
$reportes = array();\r
$tendencia = array();\r
\r
// Total de lo que se pagina: errores agrupados (vista Issues) o reportes sueltos (Eventos y detalle de un error)\r
if ($modo === 'issues') {\r
    $conteo = $db->select("SELECT COUNT(*) AS total FROM (SELECT 1 FROM errores WHERE $donde GROUP BY cuenta, huella, excepcion, tipo) g", $tipos, $valores);\r
    $por_pagina = ERR_GRUPOS_POR_PAGINA;\r
} else {\r
    $conteo = $db->select("SELECT COUNT(*) AS total FROM errores WHERE $donde", $tipos, $valores);\r
    $por_pagina = ERR_POR_PAGINA;\r
}\r
$total = !empty($conteo) ? (int)$conteo[0]['total'] : 0;\r
$paginas = max(1, (int)ceil($total / $por_pagina));\r
$pagina = max(1, min($pagina, $paginas));\r
$offset = ($pagina - 1) * $por_pagina;\r
\r
if ($modo === 'issues') {\r
    // Errores agrupados: el mismo error (misma huella) en una sola fila; el que fallo mas recientemente primero\r
    $grupos = $db->select(\r
        "SELECT cuenta, huella, excepcion, tipo, MAX(mensaje) AS mensaje, MAX(pantalla) AS pantalla, MAX(origen) AS origen, COUNT(*) AS veces, " .\r
        "COUNT(DISTINCT usuario) AS usuarios, COALESCE(MIN(NULLIF(fecha_dispositivo, '')), MIN(fecha_servidor)) AS primera, COALESCE(MAX(NULLIF(fecha_dispositivo, '')), MAX(fecha_servidor)) AS ultima, MAX(fecha_servidor) AS ultima_servidor, " .\r
        "SUM" . $expr_nuevo . " AS nuevos, MAX(id) AS ultimo_id, " .\r
        "GROUP_CONCAT(DISTINCT app_version ORDER BY app_version SEPARATOR '||') AS versiones" .\r
        ($tiene_subcuenta ? ", GROUP_CONCAT(DISTINCT NULLIF(subcuenta, '') ORDER BY subcuenta SEPARATOR '||') AS subcuentas " : " ") .\r
        "FROM errores WHERE $donde GROUP BY cuenta, huella, excepcion, tipo ORDER BY ultimo_id DESC LIMIT " .\r
        ($modo === 'issues' ? ERR_GRUPOS_POR_PAGINA . " OFFSET " . (int)$offset : "1"),\r
        $tipos,\r
        $valores\r
    );\r
    if (empty($grupos)) { $grupos = array(); }\r
\r
    // Tendencia: reportes por dia de los ultimos 14 dias, para los errores mostrados (indice 0 = hoy)\r
    $huellas = array();\r
    foreach ($grupos as $g) {\r
        if ($g['huella'] !== null && $g['huella'] !== '') { $huellas[$g['huella']] = $g['huella']; }\r
    }\r
    if (!empty($huellas)) {\r
        $huellas = array_values($huellas);\r
        $filas = $db->select(\r
            "SELECT cuenta, huella, DATEDIFF(CURDATE(), DATE(fecha_servidor)) AS hace, COUNT(*) AS n FROM errores " .\r
            "WHERE huella IN (" . implode(',', array_fill(0, count($huellas), '?')) . ") " .\r
            "AND fecha_servidor >= (CURDATE() - INTERVAL 13 DAY) GROUP BY cuenta, huella, hace",\r
            str_repeat('s', count($huellas)),\r
            $huellas\r
        );\r
        if (!empty($filas)) {\r
            foreach ($filas as $fila) {\r
                $tendencia[$fila['cuenta'] . '|' . $fila['huella']][(int)$fila['hace']] = (int)$fila['n'];\r
            }\r
        }\r
    }\r
}\r
// Estado de los errores mostrados (los que no tienen fila son "nuevo")\r
$estados = array();\r
if ($modo === 'issues' && !empty($grupos)) {\r
    $hs = array();\r
    foreach ($grupos as $gg) {\r
        if ($gg['huella'] !== null && $gg['huella'] !== '') { $hs[$gg['huella']] = $gg['huella']; }\r
    }\r
    if (!empty($hs)) {\r
        $hs = array_values($hs);\r
        $filas_estado = $db->select(\r
            "SELECT cuenta, huella, estado, resuelto_en_version, actualizado FROM error_estados WHERE huella IN (" . implode(',', array_fill(0, count($hs), '?')) . ")",\r
            str_repeat('s', count($hs)),\r
            $hs\r
        );\r
        if (!empty($filas_estado)) {\r
            foreach ($filas_estado as $fe) { $estados[$fe['cuenta'] . '|' . $fe['huella']] = $fe; }\r
        }\r
    }\r
}\r
if ($modo === 'eventos') {\r
    $reportes = $db->select(\r
        "SELECT * FROM errores WHERE $donde ORDER BY id DESC LIMIT " . ERR_POR_PAGINA . " OFFSET " . (int)$offset,\r
        $tipos,\r
        $valores\r
    );\r
    if (empty($reportes)) { $reportes = array(); }\r
}\r
$primero = $total > 0 ? $offset + 1 : 0;\r
$ultimo = min($offset + $por_pagina, $total);\r
\r
// Barra de paginacion (se dibuja abajo de la lista)\r
function err_paginacion($pagina, $paginas, $total, $primero, $ultimo, $unidad)\r
{\r
    echo '<div class="pager">';\r
    echo '<div class="pager-nav">';\r
    echo '<a class="btn btn-ghost' . ($pagina <= 1 ? ' disabled' : '') . '" href="' . err_h(err_url(array('pagina' => max(1, $pagina - 1)))) . '">Anterior</a>';\r
    echo '<span class="pager-pos"><b>' . (int)$pagina . '</b> de ' . (int)$paginas . '</span>';\r
    echo '<a class="btn btn-ghost' . ($pagina >= $paginas ? ' disabled' : '') . '" href="' . err_h(err_url(array('pagina' => min($paginas, $pagina + 1)))) . '">Siguiente</a>';\r
    echo '</div>';\r
    echo '<div class="muted">Mostrando ' . (int)$primero . '–' . (int)$ultimo . ' de ' . (int)$total . ' ' . err_h($unidad) . '</div>';\r
    echo '</div>';\r
}\r
\r
// Mini grafico de barras con los reportes de los ultimos 14 dias (el mas reciente a la derecha)\r
function err_spark($serie)\r
{\r
    $dias = 14;\r
    $max = 1;\r
    for ($i = 0; $i < $dias; $i++) {\r
        if (isset($serie[$i]) && $serie[$i] > $max) { $max = $serie[$i]; }\r
    }\r
    $svg = '<svg class="spark" viewBox="0 0 84 28" width="84" height="28" role="img" aria-label="Reportes de los últimos 14 días">';\r
    for ($i = 0; $i < $dias; $i++) {\r
        $n = isset($serie[$dias - 1 - $i]) ? $serie[$dias - 1 - $i] : 0;\r
        $alto = $n > 0 ? max(2, round(26 * $n / $max)) : 1;\r
        $svg .= '<rect x="' . ($i * 6) . '" y="' . (28 - $alto) . '" width="4" height="' . $alto . '" rx="1"' . ($n > 0 ? '' : ' class="cero"') . '/>';\r
    }\r
    return $svg . '</svg>';\r
}\r
\r
function err_icono($tipo)\r
{\r
    $c = ($tipo === 'CRASH') ? 'ico-crash' : (($tipo === 'ANR') ? 'ico-anr' : (($tipo === 'CAPTURADO') ? 'ico-cap' : 'ico-otro'));\r
    return '<span class="ico ' . $c . '" aria-hidden="true">!</span>';\r
}\r
\r
// Una fila de la lista de errores agrupados\r
function err_fila_grupo($g, $tendencia)\r
{\r
    global $cuentas, $estados;\r
    $huella = (string)$g['huella'];\r
    $versiones = ($g['versiones'] !== null && $g['versiones'] !== '') ? explode('||', $g['versiones']) : array();\r
    $sub = array();\r
    if ((string)$g['pantalla'] !== '') { $sub[] = $g['pantalla']; }\r
    if ((string)$g['origen'] !== '') { $sub[] = $g['origen']; }\r
    $url = $huella !== '' ? err_url(array('huella' => $huella, 'cuenta' => $g['cuenta'], 'pagina' => '')) : '';\r
\r
    echo '<tr class="' . ((int)$g['nuevos'] > 0 ? 'nueva' : '') . '">';\r
    echo '<td><div class="col-issue">' . err_icono($g['tipo']) . '<div class="issue-txt">';\r
    $titulo = err_h($g['excepcion'] !== '' ? $g['excepcion'] : '(sin excepción)');\r
    echo '<div class="issue-titulo ' . ($g['tipo'] === 'CRASH' ? 'rojo' : '') . '">' . ($url !== '' ? '<a href="' . err_h($url) . '">' . $titulo . '</a>' : $titulo);\r
    if ((int)$g['nuevos'] > 0) { echo ' <span class="chip chip-nuevo">' . (int)$g['nuevos'] . ' nuevo(s)</span>'; }\r
    echo '</div>';\r
    echo '<div class="issue-msg">' . err_h(err_cortar($g['mensaje'], 140)) . '</div>';\r
    if (!empty($sub)) { echo '<div class="issue-sub mono">' . err_h(implode(' · ', $sub)) . '</div>'; }\r
    echo '</div></div></td>';\r
    echo '<td class="col-trend">' . err_spark(isset($tendencia[$g['cuenta'] . '|' . $huella]) ? $tendencia[$g['cuenta'] . '|' . $huella] : array()) . '</td>';\r
    echo '<td class="num">' . (int)$g['veces'] . '</td>';\r
    echo '<td class="num">' . (int)$g['usuarios'] . '</td>';\r
    echo '<td class="col-tags"><span class="chip chip-cuenta">' . err_h(isset($cuentas[$g['cuenta']]) ? $cuentas[$g['cuenta']] : $g['cuenta']) . '</span> ';\r
    if (!empty($g['subcuentas'])) {\r
        $subs = explode('||', $g['subcuentas']);\r
        foreach (array_slice($subs, 0, 2) as $sc) { echo '<span class="chip chip-sub">' . err_h($sc) . '</span> '; }\r
        if (count($subs) > 2) { echo '<span class="chip chip-sub">+' . (count($subs) - 2) . '</span> '; }\r
    }\r
    echo '<span class="chip ' . err_badge($g['tipo']) . '">' . err_etiqueta($g['tipo']) . '</span>';\r
    $est = isset($estados[$g['cuenta'] . '|' . $huella]) ? $estados[$g['cuenta'] . '|' . $huella] : null;\r
    if ($est !== null && $est['estado'] !== 'nuevo') {\r
        echo ' ' . ficha_chip_estado($est['estado']);\r
        if ($est['estado'] === 'resuelto' && isset($g['ultima_servidor']) && $g['ultima_servidor'] > $est['actualizado']) {\r
            echo ' <span class="chip chip-reaparece">Reapareció</span>';\r
        }\r
    }\r
    foreach (array_slice($versiones, 0, 2) as $v) {\r
        echo ' <span class="chip chip-ver" title="' . err_h($v) . '">' . err_h(err_cortar($v, 24)) . '</span>';\r
    }\r
    if (count($versiones) > 2) { echo ' <span class="chip chip-ver">+' . (count($versiones) - 2) . '</span>'; }\r
    echo '</td>';\r
    echo '<td class="col-fecha"><div>' . err_h($g['ultima']) . '</div><div class="muted small">desde ' . err_h($g['primera']) . '</div></td>';\r
    echo '</tr>';\r
}\r
\r
// Un reporte (evento) desplegable con todo su detalle\r
function err_tarjeta_reporte($e, $visto_id, $vistos_extra)\r
{\r
    global $cuentas;\r
    $nombre_cuenta = isset($cuentas[$e['cuenta']]) ? $cuentas[$e['cuenta']] : $e['cuenta'];\r
    $es_nuevo = ((int)$e['id'] > $visto_id && !isset($vistos_extra[(int)$e['id']]));\r
    $punto_app = err_primer_punto_app($e['stacktrace']);\r
    $sugerencias = err_sugerencias($e);\r
    ?>\r
    <details id="r<?php echo (int)$e['id']; ?>" class="evento <?php echo $es_nuevo ? 'reporte-nuevo' : ''; ?>">\r
        <summary>\r
            <?php if ($es_nuevo) { ?><span class="chip chip-nuevo">NUEVO</span>\r
                <button type="button" class="btn btn-mini btn-visto" data-id="<?php echo (int)$e['id']; ?>" title="Marcar solo este reporte como visto">✓ Visto</button><?php } ?>\r
            <span class="chip chip-cuenta"><?php echo err_h($nombre_cuenta); ?></span>\r
            <?php if (!empty($e['subcuenta'])) { ?><span class="chip chip-sub"><?php echo err_h($e['subcuenta']); ?></span><?php } ?>\r
            <span class="chip <?php echo err_badge($e['tipo']); ?>"><?php echo err_etiqueta($e['tipo']); ?></span>\r
            <b><?php echo err_h($e['fecha_dispositivo']); ?></b> ·\r
            <?php echo err_h($e['usuario'] !== '' ? $e['usuario'] : '(sin usuario)'); ?> ·\r
            <?php echo err_h($e['fabricante'] . ' ' . $e['modelo']); ?> ·\r
            Android <?php echo err_h($e['android']); ?> ·\r
            v. <?php echo err_h($e['app_version'] !== '' ? $e['app_version'] : '(sin versión)'); ?> ·\r
            <?php echo err_h($e['pantalla']); ?> ·\r
            <span class="mono"><?php echo err_h($e['excepcion']); ?></span>\r
        </summary>\r
\r
        <div class="evento-cuerpo">\r
            <dl class="datos">\r
                <dt>Cuenta</dt><dd><?php echo err_h($nombre_cuenta); ?></dd>\r
                <?php if (!empty($e['subcuenta'])) { ?><dt>Subcuenta</dt><dd><?php echo err_h($e['subcuenta']); ?></dd><?php } ?>\r
                <dt>Usuario</dt><dd><?php echo err_h($e['usuario']); ?></dd>\r
                <dt>Versión de la app</dt><dd><?php echo err_h($e['app_version']); ?></dd>\r
                <dt>Equipo</dt><dd><?php echo err_h($e['fabricante'] . ' ' . $e['modelo']); ?></dd>\r
                <dt>Android</dt><dd><?php echo err_h($e['android']); ?> (SDK <?php echo err_h($e['sdk']); ?>)</dd>\r
                <dt>Pantalla</dt><dd><?php echo err_h($e['pantalla']); ?></dd>\r
                <dt>Origen</dt><dd><?php echo err_h($e['origen']); ?></dd>\r
                <dt>Memoria libre</dt><dd><?php echo err_h($e['memoria_libre_mb']); ?> MB<?php echo $e['memoria_baja'] == 1 ? ' <span class="rojo">(memoria baja)</span>' : ''; ?></dd>\r
                <dt>Heap de la app</dt><dd><?php echo err_h($e['heap_usado_mb']); ?> / <?php echo err_h($e['heap_max_mb']); ?> MB</dd>\r
                <dt>Red</dt><dd><?php echo err_h($e['red']); ?></dd>\r
                <dt>Batería</dt><dd><?php echo err_h($e['bateria']); ?>%</dd>\r
                <dt>Recibido en servidor</dt><dd><?php echo err_h($e['fecha_servidor']); ?></dd>\r
                <dt>ID del reporte</dt><dd><?php echo (int)$e['id']; ?></dd>\r
            </dl>\r
            <div class="evento-main">\r
                <div><b>Mensaje:</b> <?php echo err_h($e['mensaje']); ?></div>\r
                <?php if ($punto_app !== '' || !empty($sugerencias)) { ?>\r
                    <div class="sugerencias">\r
                        <b>Qué revisar (sugerencia para desarrollo)</b>\r
                        <?php if ($punto_app !== '') { ?>\r
                            <div class="small">Primer punto del código de la app: <span class="mono"><?php echo err_h($punto_app); ?></span></div>\r
                        <?php } ?>\r
                        <?php if (!empty($sugerencias)) { ?>\r
                            <ul>\r
                                <?php foreach ($sugerencias as $texto) { ?><li><?php echo err_h($texto); ?></li><?php } ?>\r
                            </ul>\r
                        <?php } ?>\r
                    </div>\r
                <?php } ?>\r
                <div class="etiqueta-bloque"><?php echo $e['tipo'] === 'TECLADO' ? 'Línea de tiempo del teclado' : (in_array($e['tipo'], array('ANR', 'SALIDA')) ? 'Detalle del cierre / congelamiento' : 'Pila del error (stack trace)'); ?></div>\r
                <pre class="stack"><?php echo err_h($e['stacktrace']); ?></pre>\r
                <div class="etiqueta-bloque">Últimos movimientos antes del error</div>\r
                <pre class="crumbs"><?php echo err_h($e['breadcrumbs']); ?></pre>\r
            </div>\r
        </div>\r
    </details>\r
    <?php\r
}\r
\r
$g0 = (!empty($grupos) && $modo === 'detalle') ? $grupos[0] : null;\r
$hay_filtros = ($f_estado !== '' || $f_cuenta !== '' || $f_subcuenta !== '' || $f_q !== '' || $f_usuario !== '' || $f_desde !== '' || $f_hasta !== '' || $f_tipo !== '' || $f_version !== '');\r
$titulo_pagina = $modo === 'detalle' ? 'Detalle del error' : ($modo === 'eventos' ? 'Eventos' : 'Issues');\r
$contador_titulo = $modo === 'issues' ? $total . ' grupos' : ($modo === 'eventos' ? $total . ' reportes' : '');\r
$inicial = strtoupper(err_cortar($_SESSION['username'], 1));\r
?>\r
<?php rt_cabecera($db, $titulo_pagina, 'issues'); ?>\r
        <header class="encabezado">\r
            <div class="titulo-fila">\r
                <h1><?php echo err_h($titulo_pagina); ?></h1>\r
                <?php if ($contador_titulo !== '') { ?><span class="pildora"><?php echo err_h($contador_titulo); ?></span><?php } ?>\r
                <?php if ($total_nuevos > 0) { ?><span class="pildora pildora-nuevo"><span id="contador-nuevos"><?php echo $total_nuevos; ?></span> nuevos</span><?php } ?>\r
            </div>\r
            <div class="acciones">\r
                <div class="tabs">\r
                    <a class="<?php echo $modo === 'eventos' ? '' : 'on'; ?>" href="<?php echo err_h(err_url(array('vista' => '', 'huella' => '', 'pagina' => ''))); ?>">Issues</a>\r
                    <a class="<?php echo $modo === 'eventos' ? 'on' : ''; ?>" href="<?php echo err_h(err_url(array('vista' => 'eventos', 'huella' => '', 'pagina' => ''))); ?>">Eventos</a>\r
                </div>\r
                <a class="btn btn-ghost" href="<?php echo err_h(err_url(array('pagina' => $pagina))); ?>">Actualizar</a>\r
                <?php if ($total_nuevos > 0) { ?>\r
                    <a class="btn btn-primario" href="<?php echo err_h(err_url(array('marcar_vistos' => 1))); ?>">Marcar todo como visto<?php echo $f_cuenta !== '' ? ' (todas las cuentas)' : ''; ?></a>\r
                <?php } ?>\r
            </div>\r
        </header>\r
\r
        <?php if ($modo !== 'detalle') { ?>\r
        <form class="filtros" method="get" action="errores_app.php">\r
            <?php if ($f_vista === 'eventos') { ?><input type="hidden" name="vista" value="eventos"><?php } ?>\r
            <?php if ($f_huella !== '') { ?><input type="hidden" name="huella" value="<?php echo err_h($f_huella); ?>"><?php } ?>\r
            <div class="buscar">\r
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>\r
                <input type="search" name="q" value="<?php echo err_h($f_q); ?>" placeholder="Buscar errores, stack traces o excepciones...">\r
            </div>\r
            <div class="filtros-fila">\r
                <select name="cuenta" aria-label="Cuenta">\r
                    <option value="">Todas las cuentas</option>\r
                    <?php foreach ($cuentas as $clave_cuenta => $nombre_c) { ?>\r
                        <option value="<?php echo err_h($clave_cuenta); ?>" <?php echo $f_cuenta === $clave_cuenta ? 'selected' : ''; ?>><?php echo err_h($nombre_c); ?></option>\r
                    <?php } ?>\r
                </select>\r
                <?php if (!empty($subcuentas)) { ?>\r
                <select name="subcuenta" aria-label="Subcuenta">\r
                    <option value="">Subcuenta: todas</option>\r
                    <?php foreach ($subcuentas as $sc) { ?>\r
                        <option value="<?php echo err_h($sc); ?>" <?php echo $f_subcuenta === $sc ? 'selected' : ''; ?>><?php echo err_h($sc); ?></option>\r
                    <?php } ?>\r
                </select>\r
                <?php } ?>\r
                <select name="estado" aria-label="Estado">\r
                    <option value="">Estado: todos</option>\r
                    <option value="abiertos" <?php echo $f_estado === 'abiertos' ? 'selected' : ''; ?>>Abiertos (nuevo y en revisión)</option>\r
                    <?php foreach (ficha_estados() as $clave_estado => $etq_estado) { ?>\r
                        <option value="<?php echo err_h($clave_estado); ?>" <?php echo $f_estado === $clave_estado ? 'selected' : ''; ?>><?php echo err_h($etq_estado); ?></option>\r
                    <?php } ?>\r
                </select>\r
                <select name="tipo" aria-label="Tipo">\r
                    <option value="">Tipo: todos</option>\r
                    <option value="CRASH" <?php echo $f_tipo === 'CRASH' ? 'selected' : ''; ?>>Cierre inesperado</option>\r
                    <option value="CAPTURADO" <?php echo $f_tipo === 'CAPTURADO' ? 'selected' : ''; ?>>Error capturado</option>\r
                    <option value="TECLADO" <?php echo $f_tipo === 'TECLADO' ? 'selected' : ''; ?>>Diagnóstico de teclado</option>\r
                    <option value="ANR" <?php echo $f_tipo === 'ANR' ? 'selected' : ''; ?>>ANR (app no responde)</option>\r
                    <option value="SALIDA" <?php echo $f_tipo === 'SALIDA' ? 'selected' : ''; ?>>Cierre por el sistema</option>\r
                </select>\r
                <input type="text" name="usuario" value="<?php echo err_h($f_usuario); ?>" placeholder="Usuario" aria-label="Usuario">\r
                <input type="text" name="version" value="<?php echo err_h($f_version); ?>" placeholder="Versión (ej: 3.3)" aria-label="Versión de la app">\r
                <label class="fecha">Desde <input type="date" name="desde" value="<?php echo err_h($f_desde); ?>"></label>\r
                <label class="fecha">Hasta <input type="date" name="hasta" value="<?php echo err_h($f_hasta); ?>"></label>\r
                <button type="submit" class="btn btn-primario">Filtrar</button>\r
                <?php if ($hay_filtros) { ?><a class="btn btn-ghost" href="<?php echo err_h(err_url(array('estado' => '', 'cuenta' => '', 'subcuenta' => '', 'q' => '', 'usuario' => '', 'desde' => '', 'hasta' => '', 'tipo' => '', 'version' => '', 'pagina' => ''))); ?>">Limpiar</a><?php } ?>\r
            </div>\r
        </form>\r
        <?php } ?>\r
\r
        <?php if ($modo === 'detalle') { ?>\r
            <?php if (empty($ficha['grupo']) || empty($ficha['evento'])) { ?>\r
                <a class="volver" href="<?php echo err_h(err_url(array('huella' => '', 'evento' => '', 'cuenta' => '', 'pagina' => ''))); ?>">← Volver a todos los errores</a>\r
                <p class="vacio">No se encontró este error (puede que ya no exista).</p>\r
            <?php } else { ficha_render($ficha, err_url(array('huella' => '', 'evento' => '', 'cuenta' => '', 'pagina' => ''))); } ?>\r
        <?php } ?>\r
\r
        <?php if ($modo === 'issues') { ?>\r
            <section class="tarjeta">\r
                <div class="tabla-wrap">\r
                <table class="tabla">\r
                    <thead>\r
                        <tr>\r
                            <th>Issue</th>\r
                            <th class="col-trend">Tendencia 14 días</th>\r
                            <th class="num">Reportes</th>\r
                            <th class="num">Usuarios</th>\r
                            <th>Etiquetas</th>\r
                            <th>Última vez</th>\r
                        </tr>\r
                    </thead>\r
                    <tbody>\r
                        <?php if (empty($grupos)) { ?>\r
                            <tr><td colspan="6" class="vacio">Sin errores registrados con estos filtros.</td></tr>\r
                        <?php } else { foreach ($grupos as $g) { err_fila_grupo($g, $tendencia); } } ?>\r
                    </tbody>\r
                </table>\r
                </div>\r
            </section>\r
            <?php err_paginacion($pagina, $paginas, $total, $primero, $ultimo, 'errores agrupados'); ?>\r
        <?php } else { ?>\r
            <?php if (empty($reportes)) { ?>\r
                <p class="vacio">Sin reportes con estos filtros.</p>\r
            <?php } else { foreach ($reportes as $e) { err_tarjeta_reporte($e, $visto_id, $vistos_extra); } } ?>\r
            <?php err_paginacion($pagina, $paginas, $total, $primero, $ultimo, 'reportes (más recientes primero)'); ?>\r
        <?php } ?>\r
\r
<?php rt_cierre_main(); ?>\r
<script>\r
    // Boton "✓ Visto" de cada reporte: lo marca como visto sin recargar la pagina (se recuerda en este navegador)\r
    document.addEventListener('click', function (ev) {\r
        var boton = ev.target.closest ? ev.target.closest('.btn-visto') : null;\r
        if (!boton) { return; }\r
        ev.preventDefault();\r
        ev.stopPropagation(); // que no abra ni cierre el detalle\r
        var id = boton.getAttribute('data-id');\r
        boton.disabled = true;\r
        fetch('errores_app.php?marcar_visto=' + encodeURIComponent(id) + '&ajax=1', { credentials: 'same-origin' })\r
            .then(function (r) {\r
                if (!r.ok) { throw new Error('http ' + r.status); }\r
                var detalle = boton.closest('details');\r
                if (detalle) {\r
                    detalle.classList.remove('reporte-nuevo');\r
                    var etiqueta = detalle.querySelector('summary .chip-nuevo');\r
                    if (etiqueta) { etiqueta.parentNode.removeChild(etiqueta); }\r
                }\r
                boton.parentNode.removeChild(boton);\r
                var contador = document.getElementById('contador-nuevos');\r
                if (contador) {\r
                    var n = parseInt(contador.textContent, 10) - 1;\r
                    contador.textContent = n > 0 ? n : 0;\r
                }\r
            })\r
            .catch(function () {\r
                boton.disabled = false;\r
                alert('No se pudo marcar como visto. Intenta de nuevo.');\r
            });\r
    });\r
\r
    // Ficha del error: "resuelto en la versión" solo aparece si el estado es Resuelto\r
    var selEstado = document.getElementById('estado-select');\r
    if (selEstado) {\r
        selEstado.addEventListener('change', function () {\r
            var campo = document.getElementById('campo-version');\r
            if (campo) { campo.style.display = selEstado.value === 'resuelto' ? '' : 'none'; }\r
        });\r
    }\r
\r
    // Botones "Copiar" (pila y JSON)\r
    document.addEventListener('click', function (ev) {\r
        var b = ev.target.closest ? ev.target.closest('.btn-copiar') : null;\r
        if (!b) { return; }\r
        var destino = document.getElementById(b.getAttribute('data-destino'));\r
        if (!destino) { return; }\r
        var texto = destino.innerText || destino.textContent;\r
        var listo = function () { var antes = b.textContent; b.textContent = '¡Copiado!'; setTimeout(function () { b.textContent = antes; }, 1500); };\r
        if (navigator.clipboard && navigator.clipboard.writeText) {\r
            navigator.clipboard.writeText(texto).then(listo, function () { alert('No se pudo copiar.'); });\r
        } else {\r
            var t = document.createElement('textarea'); t.value = texto; document.body.appendChild(t); t.select();\r
            try { document.execCommand('copy'); listo(); } catch (e) { alert('No se pudo copiar.'); }\r
            document.body.removeChild(t);\r
        }\r
    });\r
\r
    // "Solo código de la app": oculta las líneas de la pila que no son del código propio\r
    var soloApp = document.getElementById('solo-app');\r
    if (soloApp) {\r
        soloApp.addEventListener('click', function () {\r
            var pila = document.getElementById('pila-texto');\r
            var activo = pila.classList.toggle('solo-app');\r
            soloApp.textContent = activo ? 'Ver toda la pila' : 'Solo código de la app';\r
        });\r
    }\r
<\/script>\r
</body>\r
</html>\r
`,__vite_glob_0_6=`<?php\r
/**\r
 * RigelTrace - ficha de un error (detalle). Carga los datos y los dibuja.\r
 * Se usa desde errores_app.php cuando se abre un error (parametros cuenta + huella, y opcionalmente evento = id de un reporte).\r
 */\r
\r
// Estados de un error agrupado (etiqueta para mostrar)\r
function ficha_estados()\r
{\r
    return array('nuevo' => 'Nuevo', 'en_revision' => 'En revisión', 'resuelto' => 'Resuelto', 'ignorado' => 'Ignorado');\r
}\r
\r
function ficha_chip_estado($estado)\r
{\r
    $e = ficha_estados();\r
    $estado = isset($e[$estado]) ? $estado : 'nuevo';\r
    return '<span class="chip estado-' . $estado . '">' . err_h($e[$estado]) . '</span>';\r
}\r
\r
/**\r
 * Datos de la ficha de un error. Devuelve array('grupo' => null) si no existe.\r
 *  grupo     totales del error (cuenta + huella)\r
 *  evento    el reporte que se esta viendo (por defecto el mas reciente)\r
 *  nav       ids para moverse entre reportes (mas antiguo / anterior / siguiente / mas reciente) y su posicion\r
 *  serie     reportes por dia de los ultimos 30 dias (indice 0 = hoy)\r
 *  tops      distribucion por equipo, Android, version, usuario y red\r
 *  estado    fila de error_estados (o null)\r
 *  lista     los ultimos reportes de este error\r
 */\r
function ficha_cargar($db, $cuenta, $huella, $evento_id)\r
{\r
    $f = array('grupo' => null);\r
    $par = array($cuenta, $huella);\r
\r
    $g = $db->select(\r
        "SELECT cuenta, huella, excepcion, tipo, MAX(mensaje) AS mensaje, MAX(pantalla) AS pantalla, MAX(origen) AS origen, " .\r
        "COUNT(*) AS veces, COUNT(DISTINCT usuario) AS usuarios, COALESCE(MIN(NULLIF(fecha_dispositivo, '')), MIN(fecha_servidor)) AS primera, COALESCE(MAX(NULLIF(fecha_dispositivo, '')), MAX(fecha_servidor)) AS ultima, " .\r
        "MAX(fecha_servidor) AS ultima_servidor, MIN(id) AS primer_id, MAX(id) AS ultimo_id, " .\r
        "GROUP_CONCAT(DISTINCT app_version ORDER BY app_version SEPARATOR '||') AS versiones " .\r
        "FROM errores WHERE cuenta = ? AND huella = ? GROUP BY cuenta, huella, excepcion, tipo ORDER BY ultimo_id DESC LIMIT 1",\r
        'ss', $par\r
    );\r
    if (empty($g)) {\r
        return $f;\r
    }\r
    $f['grupo'] = $g[0];\r
\r
    // Reporte que se esta viendo\r
    $evento = null;\r
    if ($evento_id > 0) {\r
        $r = $db->select("SELECT * FROM errores WHERE id = ? AND cuenta = ? AND huella = ?", 'iss', array($evento_id, $cuenta, $huella));\r
        if (!empty($r)) { $evento = $r[0]; }\r
    }\r
    if ($evento === null) {\r
        $r = $db->select("SELECT * FROM errores WHERE id = ?", 'i', array((int)$g[0]['ultimo_id']));\r
        $evento = !empty($r) ? $r[0] : null;\r
    }\r
    $f['evento'] = $evento;\r
\r
    // Navegacion entre reportes\r
    $id = $evento !== null ? (int)$evento['id'] : 0;\r
    $mas_viejo = $db->select("SELECT id FROM errores WHERE cuenta = ? AND huella = ? AND id < ? ORDER BY id DESC LIMIT 1", 'ssi', array($cuenta, $huella, $id));\r
    $mas_nuevo = $db->select("SELECT id FROM errores WHERE cuenta = ? AND huella = ? AND id > ? ORDER BY id ASC LIMIT 1", 'ssi', array($cuenta, $huella, $id));\r
    $posicion = $db->select("SELECT COUNT(*) AS n FROM errores WHERE cuenta = ? AND huella = ? AND id <= ?", 'ssi', array($cuenta, $huella, $id));\r
    $f['nav'] = array(\r
        'primero' => (int)$g[0]['primer_id'],\r
        'anterior' => !empty($mas_viejo) ? (int)$mas_viejo[0]['id'] : 0,\r
        'siguiente' => !empty($mas_nuevo) ? (int)$mas_nuevo[0]['id'] : 0,\r
        'ultimo' => (int)$g[0]['ultimo_id'],\r
        'posicion' => !empty($posicion) ? (int)$posicion[0]['n'] : 1,\r
        'total' => (int)$g[0]['veces']\r
    );\r
\r
    // Reportes por dia (ultimos 30 dias)\r
    $f['serie'] = array();\r
    $s = $db->select(\r
        "SELECT DATEDIFF(CURDATE(), DATE(fecha_servidor)) AS hace, COUNT(*) AS n FROM errores " .\r
        "WHERE cuenta = ? AND huella = ? AND fecha_servidor >= (CURDATE() - INTERVAL 29 DAY) GROUP BY hace",\r
        'ss', $par\r
    );\r
    if (!empty($s)) {\r
        foreach ($s as $fila) { $f['serie'][(int)$fila['hace']] = (int)$fila['n']; }\r
    }\r
\r
    // Distribucion (las expresiones son fijas, no vienen del usuario)\r
    $f['tops'] = array(\r
        'Equipo' => ficha_top($db, $par, "CONCAT(fabricante, ' ', modelo)"),\r
        'Android' => ficha_top($db, $par, "CONCAT('Android ', android)"),\r
        'Versión de la app' => ficha_top($db, $par, "app_version"),\r
        'Usuario' => ficha_top($db, $par, "usuario"),\r
        'Red' => ficha_top($db, $par, "red")\r
    );\r
\r
    $e = $db->select("SELECT * FROM error_estados WHERE cuenta = ? AND huella = ?", 'ss', $par);\r
    $f['estado'] = !empty($e) ? $e[0] : null;\r
\r
    $p = $db->select("SELECT paquete FROM cuentas WHERE cuenta = ?", 's', array($cuenta));\r
    $f['paquete'] = (!empty($p) && $p[0]['paquete'] !== null) ? (string)$p[0]['paquete'] : '';\r
\r
    $l = $db->select(\r
        "SELECT id, tipo, fecha_dispositivo, usuario, app_version, fabricante, modelo, android FROM errores " .\r
        "WHERE cuenta = ? AND huella = ? ORDER BY id DESC LIMIT 100",\r
        'ss', $par\r
    );\r
    $f['lista'] = !empty($l) ? $l : array();\r
    return $f;\r
}\r
\r
function ficha_top($db, $par, $expresion)\r
{\r
    $r = $db->select(\r
        "SELECT $expresion AS k, COUNT(*) AS n FROM errores WHERE cuenta = ? AND huella = ? GROUP BY k ORDER BY n DESC LIMIT 5",\r
        'ss', $par\r
    );\r
    $salida = array();\r
    if (!empty($r)) {\r
        foreach ($r as $fila) {\r
            $k = trim((string)$fila['k']);\r
            $salida[] = array('k' => $k !== '' ? $k : '(sin dato)', 'n' => (int)$fila['n']);\r
        }\r
    }\r
    return $salida;\r
}\r
\r
/** Grafico de barras de los ultimos 30 dias (el mas reciente a la derecha). */\r
function ficha_grafico($serie)\r
{\r
    $dias = 30;\r
    $max = 1;\r
    for ($i = 0; $i < $dias; $i++) {\r
        if (isset($serie[$i]) && $serie[$i] > $max) { $max = $serie[$i]; }\r
    }\r
    $ancho = 600; $alto = 130; $margen_abajo = 2; $util = $alto - $margen_abajo - 6;\r
    $paso = $ancho / $dias;\r
    $svg = '<svg class="grafico" viewBox="0 0 ' . $ancho . ' ' . $alto . '" preserveAspectRatio="none" role="img" aria-label="Reportes por día, últimos 30 días">';\r
    for ($g = 0; $g <= 2; $g++) {\r
        $y = 6 + $util - ($util * $g / 2);\r
        $svg .= '<line class="rejilla" x1="0" x2="' . $ancho . '" y1="' . round($y, 1) . '" y2="' . round($y, 1) . '"/>';\r
    }\r
    for ($i = 0; $i < $dias; $i++) {\r
        $hace = $dias - 1 - $i;\r
        $n = isset($serie[$hace]) ? $serie[$hace] : 0;\r
        $h = $n > 0 ? max(3, round($util * $n / $max)) : 1;\r
        $x = $i * $paso + 2;\r
        $fecha = date('d/m', strtotime('-' . $hace . ' day'));\r
        $svg .= '<rect class="' . ($n > 0 ? 'barra' : 'barra cero') . '" x="' . round($x, 1) . '" y="' . (6 + $util - $h) . '" width="' . round($paso - 4, 1) . '" height="' . $h . '" rx="2"><title>' . $fecha . ': ' . $n . ' reporte(s)</title></rect>';\r
    }\r
    $eje = '<div class="grafico-eje">';\r
    foreach (array(29, 20, 10, 0) as $hace) {\r
        $eje .= '<span>' . date('d/m', strtotime('-' . $hace . ' day')) . '</span>';\r
    }\r
    $eje .= '</div>';\r
    return $svg . '</svg>' . $eje . '<div class="grafico-max muted small">máx. ' . $max . ' por día</div>';\r
}\r
\r
/** Pila del error con las lineas del codigo de la app resaltadas. */\r
function ficha_pila($texto, $paquete)\r
{\r
    $prefijos = array();\r
    if ($paquete !== '') {\r
        $prefijos[] = $paquete;\r
        $partes = explode('.', $paquete);\r
        if (count($partes) >= 2) { $prefijos[] = $partes[0] . '.' . $partes[1] . '.'; }\r
    } else {\r
        $prefijos[] = 'com.ejemplo.app.';\r
    }\r
    $html = '';\r
    foreach (preg_split('/\\r?\\n/', (string)$texto) as $linea) {\r
        $en_app = false;\r
        if (preg_match('/^\\s*at\\s+([\\w.$<>]+)/', $linea, $m)) {\r
            foreach ($prefijos as $p) {\r
                if (strpos($m[1], $p) === 0) { $en_app = true; break; }\r
            }\r
        }\r
        $html .= '<span class="linea' . ($en_app ? ' en-app' : '') . '">' . err_h($linea) . "\\n" . '</span>';\r
    }\r
    return $html;\r
}\r
\r
/** Linea de tiempo de los ultimos movimientos (breadcrumbs). */\r
function ficha_pasos($texto, $final)\r
{\r
    $lineas = array_values(array_filter(preg_split('/\\r?\\n/', (string)$texto), function ($l) { return trim($l) !== ''; }));\r
    $html = '<ol class="pasos">';\r
    foreach ($lineas as $l) {\r
        $hora = '';\r
        $detalle = $l;\r
        if (preg_match('/^(\\d{2}:\\d{2}:\\d{2})\\s+(.*)$/', $l, $m)) { $hora = $m[1]; $detalle = $m[2]; }\r
        $clase = 'info';\r
        if (strpos($detalle, 'Abre ') === 0) { $clase = 'abre'; }\r
        elseif (strpos($detalle, 'Cierra ') === 0) { $clase = 'cierra'; }\r
        $html .= '<li class="paso ' . $clase . '"><span class="paso-hora mono">' . err_h($hora) . '</span><span class="paso-texto">' . err_h($detalle) . '</span></li>';\r
    }\r
    $html .= '<li class="paso error"><span class="paso-hora mono">ahora</span><span class="paso-texto"><b>' . err_h($final) . '</b></span></li>';\r
    return $html . '</ol>';\r
}\r
\r
function ficha_valor($v)\r
{\r
    if ($v === true) { return 'Sí'; }\r
    if ($v === false) { return 'No'; }\r
    return (string)$v;\r
}\r
\r
/** Tarjetas de contexto: titulo => lista de pares [etiqueta, valor]. Usa las columnas del reporte y el JSON "contexto". */\r
function ficha_tarjetas($e)\r
{\r
    $ctx = array();\r
    if (isset($e['contexto']) && $e['contexto'] !== null && $e['contexto'] !== '') {\r
        $d = json_decode($e['contexto'], true);\r
        if (is_array($d)) { $ctx = $d; }\r
    }\r
    $g = function ($grupo, $clave) use ($ctx) { return isset($ctx[$grupo][$clave]) ? $ctx[$grupo][$clave] : null; };\r
    $mb = function ($v) { return $v === null || $v === '' ? null : number_format((float)$v, 0, ',', '.') . ' MB'; };\r
\r
    $t = array();\r
    $t['Usuario y app'] = array(\r
        array('Usuario', $e['usuario']),\r
        array('Versión de la app', $e['app_version']),\r
        array('Paquete', $g('app', 'paquete')),\r
        array('Proceso', $g('app', 'proceso')),\r
        array('En primer plano', $g('app', 'en_primer_plano')),\r
        array('Pantalla', $e['pantalla']),\r
        array('Librería RigelTrace', $g('app', 'libreria'))\r
    );\r
    $t['Dispositivo'] = array(\r
        array('Equipo', trim($e['fabricante'] . ' ' . $e['modelo'])),\r
        array('Marca', $g('dispositivo', 'marca')),\r
        array('Hardware', $g('dispositivo', 'hardware')),\r
        array('Arquitectura', $g('dispositivo', 'abi'))\r
    );\r
    $t['Sistema operativo'] = array(\r
        array('Android', $e['android'] . ($e['sdk'] !== null && $e['sdk'] !== '' ? ' (SDK ' . $e['sdk'] . ')' : '')),\r
        array('Compilación', $g('sistema', 'build')),\r
        array('Parche de seguridad', $g('sistema', 'parche_seguridad')),\r
        array('Idioma', $g('sistema', 'idioma')),\r
        array('Zona horaria', $g('sistema', 'zona_horaria'))\r
    );\r
    $t['Pantalla'] = array(\r
        array('Resolución', $g('pantalla', 'resolucion')),\r
        array('Densidad', $g('pantalla', 'densidad_dpi') !== null ? $g('pantalla', 'densidad_dpi') . ' dpi' : null),\r
        array('Orientación', $g('pantalla', 'orientacion'))\r
    );\r
    $t['Memoria y almacenamiento'] = array(\r
        array('Memoria libre', $mb($e['memoria_libre_mb']) . ($e['memoria_baja'] == 1 ? ' (memoria baja)' : '')),\r
        array('Memoria total', $mb($g('almacenamiento', 'memoria_total_mb'))),\r
        array('Heap de la app', $e['heap_usado_mb'] !== null && $e['heap_usado_mb'] !== '' ? $e['heap_usado_mb'] . ' / ' . $e['heap_max_mb'] . ' MB' : null),\r
        array('Almacenamiento libre', $mb($g('almacenamiento', 'libre_mb'))),\r
        array('Almacenamiento total', $mb($g('almacenamiento', 'total_mb')))\r
    );\r
    $t['Batería y red'] = array(\r
        array('Batería', $e['bateria'] !== null && $e['bateria'] !== '' ? $e['bateria'] . ' %' : null),\r
        array('Cargando', $g('bateria', 'cargando')),\r
        array('Temperatura', $g('bateria', 'temperatura_c') !== null ? $g('bateria', 'temperatura_c') . ' °C' : null),\r
        array('Red', $e['red'])\r
    );\r
    if (!empty($ctx['datos_app']) && is_array($ctx['datos_app'])) {\r
        $propios = array();\r
        foreach ($ctx['datos_app'] as $k => $v) { $propios[] = array($k, $v); }\r
        $t['Datos de la app'] = $propios;\r
    }\r
    return $t;\r
}\r
\r
/**\r
 * Texto compacto y ordenado de un error, pensado para pegarlo en una IA (o en un ticket): lo que ocurrio, a quien, en que equipo,\r
 * lo ultimo que hizo el usuario y la pila recortada, mas la pregunta concreta. Es texto plano (Markdown simple), sin HTML.\r
 */\r
function ficha_texto_ia($f, $nombre_cuenta, $sugerencias)\r
{\r
    $g = $f['grupo'];\r
    $e = $f['evento'];\r
    $estado = $f['estado'];\r
    $paquete = isset($f['paquete']) ? (string)$f['paquete'] : '';\r
    $v = function ($x) { $x = trim((string)$x); return $x === '' ? '(sin dato)' : $x; };\r
    $nombres_tipo = array('CRASH' => 'cierre inesperado de la app (crash)', 'CAPTURADO' => 'error o problema capturado por la app', 'ANR' => 'congelamiento (la app no responde, ANR)',\r
        'TECLADO' => 'diagnostico del teclado', 'SALIDA' => 'cierre de la app/proceso registrado por el sistema Android');\r
\r
    $t = array();\r
    $t[] = '# Reporte de error de una app Android (panel RigelTrace)';\r
    $t[] = '';\r
    $t[] = 'App/cuenta: ' . $nombre_cuenta . (!empty($e['subcuenta']) ? ' | Subcuenta: ' . $e['subcuenta'] : '') . ($paquete !== '' ? ' | Paquete: ' . $paquete : '');\r
    $t[] = 'Tipo: ' . $g['tipo'] . ' - ' . (isset($nombres_tipo[$g['tipo']]) ? $nombres_tipo[$g['tipo']] : '');\r
    $t[] = 'Error: ' . $v($g['excepcion']);\r
    $t[] = 'Mensaje: ' . $v($e['mensaje']);\r
    $t[] = 'Origen: ' . $v($e['origen']) . ' | Pantalla: ' . $v($e['pantalla']);\r
    $t[] = '';\r
    $t[] = '## Cuanto se repite';\r
    $t[] = '- Reportes: ' . (int)$g['veces'] . ' | Usuarios afectados: ' . (int)$g['usuarios'] . ' | Primera vez: ' . $v($g['primera']) . ' | Ultima vez: ' . $v($g['ultima']);\r
    $t[] = '- Versiones de la app afectadas: ' . ($g['versiones'] !== null && $g['versiones'] !== '' ? str_replace('||', ', ', $g['versiones']) : '(sin dato)');\r
    $t[] = '- Estado en el panel: ' . ($estado !== null ? $estado['estado'] : 'nuevo') . ($estado !== null && trim((string)$estado['nota']) !== '' ? ' | Nota: ' . trim($estado['nota']) : '');\r
    $t[] = '';\r
    $t[] = '## Este reporte (#' . (int)$e['id'] . ', ' . $v($e['fecha_dispositivo']) . ')';\r
    $t[] = '- Usuario: ' . $v($e['usuario']) . ' | Version de la app: ' . $v($e['app_version']);\r
    $t[] = '- Equipo: ' . $v(trim($e['fabricante'] . ' ' . $e['modelo'])) . ' | Android ' . $v($e['android']) . ' (SDK ' . $v($e['sdk']) . ')';\r
    $t[] = '- Red: ' . $v($e['red']) . ' | Bateria: ' . ($e['bateria'] !== null && $e['bateria'] !== '' ? $e['bateria'] . '%' : '(sin dato)')\r
        . ' | Memoria libre: ' . ($e['memoria_libre_mb'] !== null ? $e['memoria_libre_mb'] . ' MB' : '(sin dato)')\r
        . ' | Heap de la app: ' . ($e['heap_usado_mb'] !== null ? $e['heap_usado_mb'] . '/' . $e['heap_max_mb'] . ' MB' : '(sin dato)')\r
        . ($e['memoria_baja'] == 1 ? ' | MEMORIA BAJA' : '');\r
\r
    // Pasos previos\r
    $pasos = trim((string)$e['breadcrumbs']);\r
    $t[] = '';\r
    $t[] = '## Lo ultimo que hizo el usuario antes del error';\r
    $t[] = $pasos !== '' ? $pasos : '(este reporte no trae historial de pasos)';\r
\r
    // Detalle / pila recortada: las primeras lineas y las del codigo de la app\r
    $pila = trim((string)$e['stacktrace']);\r
    $t[] = '';\r
    $t[] = '## ' . ($e['tipo'] === 'TECLADO' ? 'Linea de tiempo del teclado' : (in_array($e['tipo'], array('ANR', 'SALIDA')) ? 'Detalle del cierre / congelamiento' : 'Pila del error (recortada)'));\r
    if ($pila === '') {\r
        $t[] = '(sin detalle)';\r
    } else {\r
        $lineas = preg_split('/\\r\\n|\\r|\\n/', $pila);\r
        $sal = array();\r
        $recortado = false;\r
        foreach ($lineas as $i => $l) {\r
            $es_app = ($paquete !== '' && strpos($l, $paquete) !== false) || strpos($l, 'com.ejemplo.app') !== false;\r
            if ($i < 14 || $es_app) { $sal[] = $l; }\r
            if (count($sal) >= 45) { $recortado = true; break; }\r
        }\r
        if ($recortado || count($lineas) > count($sal)) { $sal[] = '... (se omitieron lineas del sistema Android)'; }\r
        $t[] = '\`\`\`';\r
        $t[] = implode("\\n", $sal);\r
        $t[] = '\`\`\`';\r
    }\r
\r
    // Contexto del equipo y de la app (solo si el reporte lo trae)\r
    if (isset($e['contexto']) && $e['contexto'] !== null && $e['contexto'] !== '') {\r
        $dec = json_decode($e['contexto'], true);\r
        if (is_array($dec)) {\r
            $t[] = '';\r
            $t[] = '## Contexto del equipo y de la app';\r
            $n = 0;\r
            foreach ($dec as $grupo => $datos) {\r
                if (!is_array($datos)) { continue; }\r
                foreach ($datos as $k => $dato) {\r
                    if ($n++ >= 40) { break 2; }\r
                    $t[] = '- ' . $grupo . '.' . $k . ': ' . (is_bool($dato) ? ($dato ? 'si' : 'no') : $dato);\r
                }\r
            }\r
        }\r
    }\r
\r
    if (!empty($sugerencias)) {\r
        $t[] = '';\r
        $t[] = '## Pistas automaticas del panel';\r
        foreach ($sugerencias as $sg) { $t[] = '- ' . $sg; }\r
    }\r
\r
    $t[] = '';\r
    $t[] = '## Lo que necesito';\r
    $t[] = 'Analiza este reporte y dime: (1) la causa mas probable, (2) como reproducirlo, (3) como corregirlo en el codigo (indica archivo/linea si la pila lo permite) y (4) si falta algun dato, cual debo pedirle al usuario.';\r
    return implode("\\n", $t);\r
}\r
/** Dibuja toda la ficha. $f viene de ficha_cargar (con grupo no nulo). */\r
function ficha_render($f, $volver_url)\r
{\r
    global $cuentas;\r
    $g = $f['grupo'];\r
    $e = $f['evento'];\r
    $nombre_cuenta = isset($cuentas[$g['cuenta']]) ? $cuentas[$g['cuenta']] : $g['cuenta'];\r
    $estado = $f['estado'];\r
    $clave_estado = $estado !== null ? $estado['estado'] : 'nuevo';\r
    $reaparecio = ($estado !== null && $estado['estado'] === 'resuelto' && $g['ultima_servidor'] > $estado['actualizado']);\r
    $versiones = ($g['versiones'] !== null && $g['versiones'] !== '') ? explode('||', $g['versiones']) : array();\r
    $nav = $f['nav'];\r
    $url_evento = function ($id) { return err_url(array('evento' => $id)) . '#reporte'; };\r
    $punto_app = err_primer_punto_app($e['stacktrace']);\r
    $sugerencias = err_sugerencias($e);\r
    $titulo_pila = $e['tipo'] === 'TECLADO' ? 'Línea de tiempo del teclado' : (in_array($e['tipo'], array('ANR', 'SALIDA')) ? 'Detalle del cierre / congelamiento' : 'Pila del error');\r
    $final = $e['excepcion'] . ($e['pantalla'] !== '' && $e['pantalla'] !== null ? ' en ' . $e['pantalla'] : '');\r
    $json = $e;\r
    if (isset($json['contexto']) && $json['contexto'] !== null && $json['contexto'] !== '') {\r
        $dec = json_decode($json['contexto'], true);\r
        if (is_array($dec)) { $json['contexto'] = $dec; }\r
    }\r
    $json_texto = json_encode($json, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PARTIAL_OUTPUT_ON_ERROR);\r
    $texto_ia = ficha_texto_ia($f, $nombre_cuenta, $sugerencias);\r
    ?>\r
    <a class="volver" href="<?php echo err_h($volver_url); ?>">← Volver a todos los errores</a>\r
\r
    <?php if (isset($_GET['guardado'])) { ?><div class="aviso aviso-ok">Cambios guardados.</div><?php } ?>\r
    <?php if (isset($_GET['error_guardar'])) { ?><div class="aviso aviso-error">No se pudo guardar. Revisa los datos e intenta de nuevo.</div><?php } ?>\r
\r
    <section class="tarjeta ficha-cab">\r
        <div class="resumen-cab">\r
            <?php echo err_icono($g['tipo']); ?>\r
            <div class="resumen-texto">\r
                <div class="issue-titulo <?php echo $g['tipo'] === 'CRASH' ? 'rojo' : ''; ?>"><?php echo err_h($g['excepcion']); ?></div>\r
                <div class="issue-msg"><?php echo err_h($g['mensaje']); ?></div>\r
                <div class="chips">\r
                    <span class="chip chip-cuenta"><?php echo err_h($nombre_cuenta); ?></span>\r
                    <?php if (!empty($e['subcuenta'])) { ?><span class="chip chip-sub"><?php echo err_h($e['subcuenta']); ?></span><?php } ?>\r
                    <span class="chip <?php echo err_badge($g['tipo']); ?>"><?php echo err_etiqueta($g['tipo']); ?></span>\r
                    <?php echo ficha_chip_estado($clave_estado); ?>\r
                    <?php if ($estado !== null && $estado['estado'] === 'resuelto' && (string)$estado['resuelto_en_version'] !== '') { ?>\r
                        <span class="chip chip-ver">resuelto en <?php echo err_h($estado['resuelto_en_version']); ?></span>\r
                    <?php } ?>\r
                    <?php if ($reaparecio) { ?><span class="chip chip-reaparece">Reapareció después de resolverse</span><?php } ?>\r
                </div>\r
            </div>\r
        </div>\r
\r
        <div class="metricas">\r
            <div><span class="muted">Reportes</span><b><?php echo (int)$g['veces']; ?></b></div>\r
            <div><span class="muted">Usuarios afectados</span><b><?php echo (int)$g['usuarios']; ?></b></div>\r
            <div><span class="muted">Primera vez</span><b><?php echo err_h($g['primera']); ?></b></div>\r
            <div><span class="muted">Última vez</span><b><?php echo err_h($g['ultima']); ?></b></div>\r
            <div><span class="muted">Pantalla</span><b><?php echo err_h($g['pantalla']); ?></b></div>\r
            <div><span class="muted">Versiones</span><b><?php echo count($versiones); ?></b></div>\r
        </div>\r
\r
        <?php if (rt_puede_editar()) { ?>\r
        <form class="estado-form" method="post" action="<?php echo err_h(err_url()); ?>">\r
            <input type="hidden" name="accion" value="estado">\r
            <input type="hidden" name="csrf" value="<?php echo err_h($_SESSION['rt_csrf_panel']); ?>">\r
            <input type="hidden" name="cuenta" value="<?php echo err_h($g['cuenta']); ?>">\r
            <input type="hidden" name="huella" value="<?php echo err_h($g['huella']); ?>">\r
            <label>Estado\r
                <select name="estado" id="estado-select">\r
                    <?php foreach (ficha_estados() as $clave => $etq) { ?>\r
                        <option value="<?php echo err_h($clave); ?>" <?php echo $clave_estado === $clave ? 'selected' : ''; ?>><?php echo err_h($etq); ?></option>\r
                    <?php } ?>\r
                </select>\r
            </label>\r
            <label id="campo-version" style="<?php echo $clave_estado === 'resuelto' ? '' : 'display:none'; ?>">Resuelto en la versión\r
                <input type="text" name="resuelto_en_version" maxlength="40" value="<?php echo err_h($estado !== null ? $estado['resuelto_en_version'] : ''); ?>" placeholder="ej: 1.4">\r
            </label>\r
            <label>Responsable\r
                <input type="text" name="responsable" maxlength="60" value="<?php echo err_h($estado !== null && isset($estado['responsable']) ? $estado['responsable'] : ''); ?>" placeholder="quién lo atiende">\r
            </label>\r
            <label class="estado-nota">Nota\r
                <textarea name="nota" rows="2" maxlength="2000" placeholder="Qué se encontró, qué falta, enlace al ticket..."><?php echo err_h($estado !== null ? $estado['nota'] : ''); ?></textarea>\r
            </label>\r
            <div class="estado-acciones">\r
                <button type="submit" class="btn btn-primario">Guardar</button>\r
                <?php if ($estado !== null) { ?>\r
                    <span class="muted small">Actualizado <?php echo err_h($estado['actualizado']); ?><?php echo isset($estado['actualizado_por']) && $estado['actualizado_por'] !== null && $estado['actualizado_por'] !== '' ? ' por ' . err_h($estado['actualizado_por']) : ''; ?></span>\r
                <?php } ?>\r
            </div>\r
        </form>\r
        <?php } else { ?>\r
        <p class="muted small" style="margin-top:14px">Tu rol es de solo lectura: no puedes cambiar el estado de este error.</p>\r
        <?php } ?>\r
    </section>\r
\r
    <div class="ficha-dos">\r
        <section class="tarjeta pad">\r
            <h2 class="bloque-titulo">Reportes por día <span class="muted small">(últimos 30 días)</span></h2>\r
            <?php echo ficha_grafico($f['serie']); ?>\r
            <?php if (!empty($versiones)) { ?>\r
                <div class="versiones-ficha"><span class="muted small">Versiones afectadas:</span>\r
                    <?php foreach ($versiones as $ver) { ?><span class="chip chip-ver" title="<?php echo err_h($ver); ?>"><?php echo err_h($ver); ?></span><?php } ?>\r
                </div>\r
            <?php } ?>\r
        </section>\r
        <section class="tarjeta pad">\r
            <h2 class="bloque-titulo">Quién y dónde ocurre</h2>\r
            <?php foreach ($f['tops'] as $titulo => $filas) { if (empty($filas)) { continue; } ?>\r
                <div class="top-grupo">\r
                    <div class="top-titulo muted small"><?php echo err_h($titulo); ?></div>\r
                    <?php foreach ($filas as $fila) { $pct = $g['veces'] > 0 ? round(100 * $fila['n'] / $g['veces']) : 0; ?>\r
                        <div class="top-fila" title="<?php echo err_h($fila['k']); ?>: <?php echo (int)$fila['n']; ?> reporte(s)">\r
                            <span class="top-etq"><?php echo err_h(err_cortar($fila['k'], 34)); ?></span>\r
                            <span class="top-barra"><i style="width:<?php echo (int)$pct; ?>%"></i></span>\r
                            <span class="top-pct"><?php echo (int)$pct; ?>%</span>\r
                        </div>\r
                    <?php } ?>\r
                </div>\r
            <?php } ?>\r
        </section>\r
    </div>\r
\r
    <a id="reporte"></a>\r
    <nav class="ficha-nav tarjeta">\r
        <div class="ficha-nav-botones">\r
            <a class="btn btn-ghost <?php echo $nav['anterior'] ? '' : 'disabled'; ?>" href="<?php echo err_h($url_evento($nav['primero'])); ?>" title="El primer reporte de este error">⏮</a>\r
            <a class="btn btn-ghost <?php echo $nav['anterior'] ? '' : 'disabled'; ?>" href="<?php echo err_h($url_evento($nav['anterior'] ?: $e['id'])); ?>">← Más antiguo</a>\r
            <span class="ficha-nav-pos">Reporte <b><?php echo (int)$nav['posicion']; ?></b> de <?php echo (int)$nav['total']; ?> · #<?php echo (int)$e['id']; ?> · <?php echo err_h($e['fecha_dispositivo']); ?></span>\r
            <a class="btn btn-ghost <?php echo $nav['siguiente'] ? '' : 'disabled'; ?>" href="<?php echo err_h($url_evento($nav['siguiente'] ?: $e['id'])); ?>">Más reciente →</a>\r
            <a class="btn btn-ghost <?php echo $nav['siguiente'] ? '' : 'disabled'; ?>" href="<?php echo err_h($url_evento($nav['ultimo'])); ?>" title="El reporte más reciente">⏭</a>\r
        </div>\r
        <div class="ficha-saltos">\r
            Ir a:\r
            <a href="#sec-ia">Para IA</a>\r
            <a href="#sec-resumen">Resumen</a>\r
            <?php if ($punto_app !== '' || !empty($sugerencias)) { ?><a href="#sec-revisar">Qué revisar</a><?php } ?>\r
            <a href="#sec-pila"><?php echo $e['tipo'] === 'TECLADO' ? 'Línea de tiempo' : 'Pila'; ?></a>\r
            <a href="#sec-pasos">Pasos previos</a>\r
            <a href="#sec-contexto">Equipo y contexto</a>\r
            <a href="#sec-todos">Todos los reportes</a>\r
            <a href="#sec-json">JSON</a>\r
        </div>\r
    </nav>\r
\r
    <section class="tarjeta pad seccion-ia" id="sec-ia">\r
        <div class="bloque-cab">\r
            <h2 class="bloque-titulo">Copiar para IA <span class="muted small">(pega esto en ChatGPT, Claude o un ticket y entenderá el problema)</span></h2>\r
            <button type="button" class="btn btn-primario btn-copiar" data-destino="ia-texto">Copiar reporte</button>\r
        </div>\r
        <pre class="crumbs ia-texto" id="ia-texto"><?php echo err_h($texto_ia); ?></pre>\r
        <div class="bloque-cab" style="margin-top:14px">\r
            <h2 class="bloque-titulo">Revisarlo con Claude Code <span class="muted small">(si lo tienes <a href="cuenta.php#claude-code">conectado a RigelTrace</a>: abre el proyecto de la app y pega esto)</span></h2>\r
            <button type="button" class="btn btn-copiar" data-destino="cc-texto">Copiar</button>\r
        </div>\r
        <pre class="crumbs" id="cc-texto">Revisa en RigelTrace el error con huella <?php echo err_h($g['huella']); ?> de la cuenta <?php echo err_h($g['cuenta']); ?> (herramienta ver_error) y busca la causa en el código de este proyecto. No cambies archivos ni el estado del error hasta que te lo confirme.</pre>\r
    </section>\r
    <section class="tarjeta pad" id="sec-resumen">\r
        <h2 class="bloque-titulo">Resumen de este reporte</h2>\r
        <div class="resumen-grid">\r
            <div><span class="muted">Mensaje</span><b><?php echo err_h($e['mensaje']); ?></b></div>\r
            <div><span class="muted">Origen</span><b class="mono"><?php echo err_h($e['origen']); ?></b></div>\r
            <div><span class="muted">Usuario</span><b><?php echo err_h($e['usuario'] !== '' ? $e['usuario'] : '(sin usuario)'); ?></b></div>\r
            <div><span class="muted">Versión de la app</span><b><?php echo err_h($e['app_version']); ?></b></div>\r
            <div><span class="muted">Equipo</span><b><?php echo err_h($e['fabricante'] . ' ' . $e['modelo']); ?> · Android <?php echo err_h($e['android']); ?></b></div>\r
            <div><span class="muted">Recibido en el servidor</span><b><?php echo err_h($e['fecha_servidor']); ?></b></div>\r
        </div>\r
    </section>\r
\r
    <?php if ($punto_app !== '' || !empty($sugerencias)) { ?>\r
        <section class="tarjeta pad" id="sec-revisar">\r
            <h2 class="bloque-titulo">Qué revisar <span class="muted small">(sugerencia para desarrollo)</span></h2>\r
            <div class="sugerencias">\r
                <?php if ($punto_app !== '') { ?>\r
                    <div class="small">Primer punto del código de la app: <span class="mono"><?php echo err_h($punto_app); ?></span></div>\r
                <?php } ?>\r
                <?php if (!empty($sugerencias)) { ?>\r
                    <ul><?php foreach ($sugerencias as $texto) { ?><li><?php echo err_h($texto); ?></li><?php } ?></ul>\r
                <?php } ?>\r
            </div>\r
        </section>\r
    <?php } ?>\r
\r
    <section class="tarjeta pad" id="sec-pila">\r
        <div class="bloque-cab">\r
            <h2 class="bloque-titulo"><?php echo err_h($titulo_pila); ?></h2>\r
            <div>\r
                <?php if ($e['tipo'] !== 'TECLADO') { ?><button type="button" class="btn btn-mini" id="solo-app" title="Mostrar solo las líneas del código de la app">Solo código de la app</button><?php } ?>\r
                <button type="button" class="btn btn-mini btn-copiar" data-destino="pila-texto">Copiar</button>\r
            </div>\r
        </div>\r
        <pre class="stack" id="pila-texto"><?php echo ficha_pila($e['stacktrace'], $f['paquete']); ?></pre>\r
    </section>\r
\r
    <section class="tarjeta pad" id="sec-pasos">\r
        <h2 class="bloque-titulo">Pasos previos <span class="muted small">(lo último que hizo el usuario antes del error)</span></h2>\r
        <?php if (trim((string)$e['breadcrumbs']) === '') { ?>\r
            <p class="muted">Este reporte no trae historial de pasos.</p>\r
        <?php } else { echo ficha_pasos($e['breadcrumbs'], $final); } ?>\r
    </section>\r
\r
    <section id="sec-contexto">\r
        <h2 class="bloque-titulo bloque-suelto">Equipo y contexto</h2>\r
        <?php if (!isset($e['contexto']) || $e['contexto'] === null || $e['contexto'] === '') { ?>\r
            <p class="muted small">Este reporte no trae el contexto ampliado (almacenamiento, idioma, pantalla...): lo envía la librería RigelTrace Android 1.1.0 o superior.</p>\r
        <?php } ?>\r
        <div class="tarjetas-ctx">\r
            <?php foreach (ficha_tarjetas($e) as $titulo => $pares) {\r
                $pares = array_values(array_filter($pares, function ($p) { return $p[1] !== null && $p[1] !== '' && trim(ficha_valor($p[1])) !== ''; }));\r
                if (empty($pares)) { continue; } ?>\r
                <div class="tarjeta pad ctx">\r
                    <div class="ctx-titulo"><?php echo err_h($titulo); ?></div>\r
                    <dl class="datos">\r
                        <?php foreach ($pares as $p) { ?><dt><?php echo err_h($p[0]); ?></dt><dd><?php echo err_h(ficha_valor($p[1])); ?></dd><?php } ?>\r
                    </dl>\r
                </div>\r
            <?php } ?>\r
        </div>\r
    </section>\r
\r
    <section class="tarjeta pad" id="sec-todos">\r
        <h2 class="bloque-titulo">Todos los reportes de este error <span class="muted small">(los últimos <?php echo count($f['lista']); ?>)</span></h2>\r
        <div class="tabla-wrap">\r
            <table class="tabla tabla-chica">\r
                <thead><tr><th>#</th><th>Fecha</th><th>Usuario</th><th>Versión</th><th>Equipo</th><th>Android</th></tr></thead>\r
                <tbody>\r
                    <?php foreach ($f['lista'] as $fila) { ?>\r
                        <tr class="<?php echo (int)$fila['id'] === (int)$e['id'] ? 'fila-activa' : ''; ?>">\r
                            <td><a href="<?php echo err_h($url_evento($fila['id'])); ?>">#<?php echo (int)$fila['id']; ?></a></td>\r
                            <td><?php echo err_h($fila['fecha_dispositivo']); ?></td>\r
                            <td><?php echo err_h($fila['usuario']); ?></td>\r
                            <td><?php echo err_h(err_cortar($fila['app_version'], 30)); ?></td>\r
                            <td><?php echo err_h($fila['fabricante'] . ' ' . $fila['modelo']); ?></td>\r
                            <td><?php echo err_h($fila['android']); ?></td>\r
                        </tr>\r
                    <?php } ?>\r
                </tbody>\r
            </table>\r
        </div>\r
    </section>\r
\r
    <section class="tarjeta pad" id="sec-json">\r
        <details>\r
            <summary class="bloque-titulo">JSON del reporte</summary>\r
            <div class="bloque-cab"><span class="muted small">Todos los datos tal como están guardados.</span>\r
                <button type="button" class="btn btn-mini btn-copiar" data-destino="json-texto">Copiar</button></div>\r
            <pre class="crumbs" id="json-texto"><?php echo err_h($json_texto); ?></pre>\r
        </details>\r
    </section>\r
    <?php\r
}\r
`,__vite_glob_0_7=`<?php\r
/**\r
 * RigelTrace - graficos SVG sin dependencias para la pagina Resumen (anillos, barras, area, pastillas).\r
 * Son interactivos: al pasar el mouse muestran un globo con el dato (panel.js lee data-tip) y al hacer clic abren\r
 * la lista de errores ya filtrada (los enlaces son <a href> normales). Los colores salen de style.css (clases g-*).\r
 * Todas las funciones devuelven HTML/SVG como texto.\r
 */\r
\r
/** Anillo con porcentaje en el centro. $href y $tip (opcionales) lo vuelven clicable y con globo. */\r
function rt_g_anillo($pct, $a, $b, $tam = 112, $texto = null, $href = '', $tip = '')\r
{\r
    static $n = 0;\r
    $n++;\r
    $pct = max(0, min(100, (float)$pct));\r
    $r = 40;\r
    $c = 2 * M_PI * $r;\r
    $largo = $c * $pct / 100;\r
    $id = 'ga' . $n;\r
    $centro = $texto !== null ? $texto : round($pct) . '%';\r
    $contenido = '<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">' .\r
        '<defs><linearGradient id="' . $id . '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' . $a . '"/><stop offset="1" stop-color="' . $b . '"/></linearGradient></defs>' .\r
        '<circle class="g-pista" cx="50" cy="50" r="' . $r . '" fill="none" stroke-width="11"/>' .\r
        ($pct > 0 ? '<circle class="g-arco" cx="50" cy="50" r="' . $r . '" fill="none" stroke="url(#' . $id . ')" stroke-width="11" stroke-linecap="round" ' .\r
            'stroke-dasharray="' . round($largo, 2) . ' ' . round($c, 2) . '" transform="rotate(-90 50 50)"/>' : '') .\r
        '</svg><span class="anillo-g-txt">' . rt_h($centro) . '</span>';\r
    $estilo = 'style="width:' . (int)$tam . 'px;height:' . (int)$tam . 'px"';\r
    $tipattr = $tip !== '' ? ' data-tip="' . rt_h($tip) . '"' : '';\r
    if ($href !== '') {\r
        return '<a class="anillo-g clic" href="' . rt_h($href) . '" ' . $estilo . $tipattr . '>' . $contenido . '</a>';\r
    }\r
    return '<div class="anillo-g" ' . $estilo . $tipattr . '>' . $contenido . '</div>';\r
}\r
\r
/**\r
 * Barras agrupadas por dia: serie 1 (reportes) y serie 2 (usuarios). Cada dia es un enlace a los eventos de ese dia.\r
 * $dias = array de array('etq' => '05/11', 'fecha' => '2026-11-05', 'rep' => n, 'usu' => n, 'mostrar' => bool).\r
 * $cuenta: cuenta del filtro (para que el clic la conserve).\r
 */\r
function rt_g_barras($dias, $cuenta = '')\r
{\r
    $w = 420; $h = 170; $izq = 32; $abajo = 22; $arriba = 8;\r
    $s1 = array(); $s2 = array();\r
    foreach ($dias as $d) { $s1[] = $d['rep']; $s2[] = $d['usu']; }\r
    $max = max(1, max($s1), max($s2));\r
    $paso = max(1, (int)ceil($max / 4));\r
    $tope = $paso * 4;\r
    $n = count($dias);\r
    $ancho = ($w - $izq) / max(1, $n);\r
    $area = $h - $abajo - $arriba;\r
    $svg = '<svg viewBox="0 0 ' . $w . ' ' . $h . '" width="100%" height="auto" role="img" aria-label="Reportes por día">';\r
    for ($i = 0; $i <= 4; $i++) {\r
        $y = $arriba + $area * (1 - $i / 4);\r
        $svg .= '<line class="g-linea" x1="' . $izq . '" y1="' . round($y, 1) . '" x2="' . $w . '" y2="' . round($y, 1) . '"/>';\r
        $svg .= '<text class="g-txt" x="' . ($izq - 6) . '" y="' . round($y + 3, 1) . '" text-anchor="end" font-size="9">' . ($paso * $i) . '</text>';\r
    }\r
    foreach ($dias as $i => $d) {\r
        $x = $izq + $i * $ancho;\r
        $bw = max(2, $ancho * 0.3);\r
        $x0 = $x + ($ancho - $bw * 1.7) / 2;\r
        $h1 = $area * ($d['rep'] / $tope);\r
        $h2 = $area * ($d['usu'] / $tope);\r
        $url = 'errores_app.php?' . http_build_query(array_filter(array('vista' => 'eventos', 'desde' => $d['fecha'], 'hasta' => $d['fecha'], 'cuenta' => $cuenta)));\r
        $tip = $d['etq'] . ' · ' . (int)$d['rep'] . ' reportes · ' . (int)$d['usu'] . ' usuarios';\r
        $svg .= '<a class="g-col" href="' . rt_h($url) . '" data-tip="' . rt_h($tip) . '">' .\r
            '<rect class="g-hit" x="' . round($x, 1) . '" y="' . $arriba . '" width="' . round($ancho, 1) . '" height="' . $area . '"/>' .\r
            '<rect class="g-b2" x="' . round($x0 + $bw * 0.7, 1) . '" y="' . round($h - $abajo - $h2, 1) . '" width="' . round($bw, 1) . '" height="' . round($h2, 1) . '" rx="2"/>' .\r
            '<rect class="g-b1" x="' . round($x0, 1) . '" y="' . round($h - $abajo - $h1, 1) . '" width="' . round($bw, 1) . '" height="' . round($h1, 1) . '" rx="2"/>' .\r
            '</a>';\r
        if (!empty($d['mostrar'])) {\r
            $svg .= '<text class="g-txt" x="' . round($x + $ancho / 2, 1) . '" y="' . ($h - 6) . '" text-anchor="middle" font-size="9">' . rt_h($d['etq']) . '</text>';\r
        }\r
    }\r
    return $svg . '</svg>';\r
}\r
\r
/** Area suavizada de una serie por dia. Cada punto es un enlace a los eventos de ese dia. */\r
function rt_g_area($dias, $cuenta = '')\r
{\r
    static $n = 0;\r
    $n++;\r
    $w = 420; $h = 140; $arriba = 12; $abajo = 6;\r
    $vals = array();\r
    foreach ($dias as $d) { $vals[] = $d['rep']; }\r
    $max = max(1, max($vals));\r
    $cnt = count($vals);\r
    $pts = array();\r
    for ($i = 0; $i < $cnt; $i++) {\r
        $x = $cnt > 1 ? $w * $i / ($cnt - 1) : $w / 2;\r
        $y = $arriba + ($h - $arriba - $abajo) * (1 - $vals[$i] / $max);\r
        $pts[] = array($x, $y);\r
    }\r
    $d = 'M' . round($pts[0][0], 1) . ',' . round($pts[0][1], 1);\r
    for ($i = 0; $i < $cnt - 1; $i++) {\r
        $p0 = $pts[max(0, $i - 1)]; $p1 = $pts[$i]; $p2 = $pts[$i + 1]; $p3 = $pts[min($cnt - 1, $i + 2)];\r
        $c1x = $p1[0] + ($p2[0] - $p0[0]) / 6; $c1y = $p1[1] + ($p2[1] - $p0[1]) / 6;\r
        $c2x = $p2[0] - ($p3[0] - $p1[0]) / 6; $c2y = $p2[1] - ($p3[1] - $p1[1]) / 6;\r
        $c1y = min($h - $abajo, max($arriba, $c1y)); $c2y = min($h - $abajo, max($arriba, $c2y));\r
        $d .= ' C' . round($c1x, 1) . ',' . round($c1y, 1) . ' ' . round($c2x, 1) . ',' . round($c2y, 1) . ' ' . round($p2[0], 1) . ',' . round($p2[1], 1);\r
    }\r
    $relleno = $d . ' L' . $w . ',' . $h . ' L0,' . $h . ' Z';\r
    $id = 'gr' . $n;\r
    $svg = '<svg viewBox="0 0 ' . $w . ' ' . $h . '" width="100%" height="auto" preserveAspectRatio="none" role="img" aria-label="Reportes por día">' .\r
        '<defs><linearGradient id="' . $id . '" x1="0" y1="0" x2="0" y2="1"><stop class="g-area-a" offset="0"/><stop class="g-area-b" offset="1"/></linearGradient></defs>';\r
    foreach (array(0.2, 0.55) as $f) {\r
        $svg .= '<line class="g-linea g-punteada" x1="0" y1="' . round($h * $f, 1) . '" x2="' . $w . '" y2="' . round($h * $f, 1) . '"/>';\r
    }\r
    $svg .= '<path d="' . $relleno . '" fill="url(#' . $id . ')"/><path class="g-curva" d="' . $d . '" fill="none" stroke-width="3" stroke-linecap="round" vector-effect="non-scaling-stroke"/>';\r
    $ancho = $w / max(1, $cnt);\r
    foreach ($dias as $i => $dd) {\r
        $url = 'errores_app.php?' . http_build_query(array_filter(array('vista' => 'eventos', 'desde' => $dd['fecha'], 'hasta' => $dd['fecha'], 'cuenta' => $cuenta)));\r
        $tip = $dd['etq'] . ' · ' . (int)$dd['rep'] . ' reportes';\r
        $x = $cnt > 1 ? $w * $i / ($cnt - 1) : $w / 2;\r
        $svg .= '<a class="g-col" href="' . rt_h($url) . '" data-tip="' . rt_h($tip) . '">' .\r
            '<rect class="g-hit" x="' . round($x - $ancho / 2, 1) . '" y="0" width="' . round($ancho, 1) . '" height="' . $h . '"/>' .\r
            '<line class="g-guia" x1="' . round($x, 1) . '" y1="0" x2="' . round($x, 1) . '" y2="' . $h . '" vector-effect="non-scaling-stroke"/>' .\r
            '<ellipse class="g-punto" cx="' . round($x, 1) . '" cy="' . round($pts[$i][1], 1) . '" rx="3.2" ry="5" vector-effect="non-scaling-stroke"/></a>';\r
    }\r
    $svg .= '</svg>';\r
    $eje = '<div class="g-eje">';\r
    foreach ($dias as $dd) { $eje .= '<span>' . rt_h($dd['dia']) . '</span>'; }\r
    return $svg . $eje . '</div>';\r
}\r
\r
/** Pastillas verticales (valor arriba, relleno proporcional). $items = array(array(valor, color_a, color_b, href, tip), ...). */\r
function rt_g_pastillas($items)\r
{\r
    $max = 1;\r
    foreach ($items as $it) { $max = max($max, $it[0]); }\r
    $html = '<div class="pastillas">';\r
    foreach ($items as $it) {\r
        $pct = max(6, round(100 * $it[0] / $max));\r
        $abre = isset($it[3]) && $it[3] !== '' ? '<a class="pastilla clic" href="' . rt_h($it[3]) . '"' : '<div class="pastilla"';\r
        $cierra = isset($it[3]) && $it[3] !== '' ? '</a>' : '</div>';\r
        $tip = isset($it[4]) && $it[4] !== '' ? ' data-tip="' . rt_h($it[4]) . '"' : '';\r
        $html .= $abre . $tip . '><b>' . number_format($it[0], 0, ',', '.') . '</b><div class="pastilla-caja"><i style="height:' . $pct . '%;background:linear-gradient(180deg,' . $it[1] . ',' . $it[2] . ')"></i></div>' . $cierra;\r
    }\r
    return $html . '</div>';\r
}\r
`,__vite_glob_0_8=`<?php\r
/**\r
 * RigelTrace - Guia de integracion: tutorial paso a paso para conectar una app Android al panel.\r
 * Los fragmentos de codigo se rellenan solos con la cuenta elegida y la direccion real de este servidor.\r
 */\r
\r
require_once 'auth.php';\r
rt_requerir_login();\r
\r
require_once 'DataSource.php';\r
require_once 'layout.php';\r
$db = new \\Phppot\\DataSource();\r
\r
$cuentas = array();\r
$cuentas_perm = rt_cuentas_permitidas($db);\r
foreach ((array)$db->select('SELECT cuenta, nombre, paquete FROM cuentas WHERE activa = 1 ORDER BY nombre') as $c) {\r
    if ($cuentas_perm === null || in_array($c['cuenta'], $cuentas_perm, true)) { $cuentas[$c['cuenta']] = $c; }\r
}\r
$elegida = isset($_GET['cuenta']) && isset($cuentas[$_GET['cuenta']]) ? $_GET['cuenta'] : (empty($cuentas) ? 'mi-app' : key($cuentas));\r
\r
// Direccion real del receptor, deducida de donde esta instalado el panel (.../RigelTrace/web/guia.php -> .../RigelTrace/api/...)\r
$esquema = rt_https() ? 'https' : 'http';\r
$raiz = rtrim(str_replace('\\\\', '/', dirname(dirname($_SERVER['SCRIPT_NAME']))), '/');\r
$url_receptor = $esquema . '://' . $_SERVER['HTTP_HOST'] . $raiz . '/api/insert_error_app.php';\r
$aar = 'rigeltrace-1.2.0.aar';\r
$aar_existe = file_exists(__DIR__ . '/descargas/' . $aar);\r
\r
rt_cabecera($db, 'Guía de integración', 'guia');\r
?>\r
<header class="encabezado">\r
    <div class="titulo-fila"><h1>Guía de integración</h1><span class="pildora">Android · 5 pasos</span></div>\r
</header>\r
\r
<section class="tarjeta pad guia-intro">\r
    <p><b>RigelTrace</b> recibe los errores de tus apps (cierres, congelamientos, problemas que la app avise) y los muestra aquí. Conectar una app Android\r
        toma unos 10 minutos y <b>no hace falta escribir código</b>: se copia un archivo, se agrega una línea y tres datos al manifest.</p>\r
    <div class="guia-cuenta">\r
        <label>¿Para qué cuenta es? (se usa en los fragmentos de abajo)\r
            <select id="sel-cuenta">\r
                <?php foreach ($cuentas as $k => $c) { ?><option value="<?php echo rt_h($k); ?>" <?php echo $elegida === $k ? 'selected' : ''; ?>><?php echo rt_h($c['nombre']); ?> (<?php echo rt_h($k); ?>)</option><?php } ?>\r
                <?php if (empty($cuentas)) { ?><option value="mi-app">mi-app (ejemplo)</option><?php } ?>\r
            </select>\r
        </label>\r
        <label>¿Cómo se llama el usuario en las preferencias de la app? <small class="muted">(archivo|clave)</small>\r
            <input type="text" id="in-usuario" value="MisPreferencias|User" spellcheck="false">\r
        </label>\r
    </div>\r
    <p class="muted small">¿Tu app no está en la lista? Un administrador la da de alta en <a href="ajustes.php">Ajustes → Nueva cuenta</a>.</p>\r
</section>\r
\r
<ol class="pasos-guia">\r
\r
    <li class="tarjeta pad paso-g">\r
        <div class="paso-num">1</div>\r
        <div class="paso-cuerpo">\r
            <h2>Descarga la librería y cópiala a tu proyecto</h2>\r
            <p>Es un solo archivo, <code><?php echo rt_h($aar); ?></code> (no tiene dependencias). Cópialo a la carpeta <code>app/libs/</code> de tu proyecto; si no existe, créala.</p>\r
            <?php if ($aar_existe) { ?><p><a class="btn btn-primario" href="descargas/<?php echo rt_h($aar); ?>" download>Descargar <?php echo rt_h($aar); ?></a></p>\r
            <?php } else { ?><p class="muted small">El archivo está en el repositorio <b>rigeltrace-android</b>, carpeta <code>dist/</code>.</p><?php } ?>\r
            <p class="aviso aviso-ok small"><b>Importante:</b> sube el <code>.aar</code> también a git (<code>git add app/libs/<?php echo rt_h($aar); ?></code>). Si falta en el repositorio, a tus compañeros les saldrá el error <i>"Null extracted folder for artifact"</i>.</p>\r
        </div>\r
    </li>\r
\r
    <li class="tarjeta pad paso-g">\r
        <div class="paso-num">2</div>\r
        <div class="paso-cuerpo">\r
            <h2>Agrega una línea en <code>app/build.gradle</code></h2>\r
            <p>Dentro de <code>dependencies { ... }</code>:</p>\r
            <div class="bloque-codigo"><button type="button" class="btn btn-mini" data-copiar-bloque="c-gradle">Copiar</button>\r
<pre id="c-gradle">implementation files('libs/<?php echo rt_h($aar); ?>')</pre></div>\r
            <p class="muted small">Requisitos: <code>minSdk</code> 24 o más y Java 8 o más. Si tu proyecto usa otro número de versión, el nombre del archivo debe coincidir.</p>\r
        </div>\r
    </li>\r
\r
    <li class="tarjeta pad paso-g">\r
        <div class="paso-num">3</div>\r
        <div class="paso-cuerpo">\r
            <h2>Agrega tres datos en <code>AndroidManifest.xml</code></h2>\r
            <p>Dentro de <code>&lt;application ...&gt;</code> (no hace falta tocar la clase <code>Application</code>):</p>\r
            <div class="bloque-codigo"><button type="button" class="btn btn-mini" data-copiar-bloque="c-manifest">Copiar</button>\r
<pre id="c-manifest">&lt;!-- RigelTrace: capturador de errores --&gt;\r
&lt;meta-data android:name="rigeltrace.cuenta" android:value="<span class="v-cuenta"><?php echo rt_h($elegida); ?></span>" /&gt;\r
&lt;meta-data android:name="rigeltrace.url"\r
           android:value="<?php echo rt_h($url_receptor); ?>" /&gt;\r
&lt;meta-data android:name="rigeltrace.usuario_prefs" android:value="<span class="v-usuario">MisPreferencias|User</span>" /&gt;</pre></div>\r
            <table class="tabla tabla-chica">\r
                <thead><tr><th>Dato</th><th>Qué es</th></tr></thead>\r
                <tbody>\r
                    <tr><td class="mono">rigeltrace.cuenta</td><td><b>Obligatorio.</b> Identifica a tu app en el panel. Debe existir en RigelTrace.</td></tr>\r
                    <tr><td class="mono">rigeltrace.url</td><td><b>Obligatorio.</b> Dirección del receptor (ya viene con la de este servidor).</td></tr>\r
                    <tr><td class="mono">rigeltrace.usuario_prefs</td><td>Recomendado. <code>NOMBRE_DE_PREFERENCIAS|CLAVE</code>: dónde guarda tu app el usuario que inició sesión, para que cada error diga quién lo tuvo.</td></tr>\r
                    <tr><td class="mono">rigeltrace.subcuenta_prefs</td><td>Opcional. Igual que el anterior pero para un segundo nivel (por ejemplo el cliente del alumno). Permite filtrar por él en el panel.</td></tr>\r
                </tbody>\r
            </table>\r
        </div>\r
    </li>\r
\r
    <li class="tarjeta pad paso-g">\r
        <div class="paso-num">4</div>\r
        <div class="paso-cuerpo">\r
            <h2>Compila y comprueba que llega al panel</h2>\r
            <ol>\r
                <li>Instala la app en un celular de prueba (con internet).</li>\r
                <li>Para forzar un reporte de prueba, llama una vez a <code>RigelTrace.enviarPrueba()</code> (por ejemplo desde un botón oculto de depuración):\r
                    <div class="bloque-codigo"><button type="button" class="btn btn-mini" data-copiar-bloque="c-prueba">Copiar</button>\r
<pre id="c-prueba">com.rigeltrace.android.RigelTrace.enviarPrueba();</pre></div></li>\r
                <li>Abre el <a href="errores_app.php?cuenta=<?php echo rt_h($elegida); ?>">panel de esta cuenta</a> y busca el error <b>PRUEBA_RIGELTRACE</b>. Si aparece, la integración funciona.</li>\r
            </ol>\r
            <p class="muted small">Si no quieres escribir código, basta con que la app se cierre una vez con un error: el cierre se captura solo.</p>\r
        </div>\r
    </li>\r
\r
    <li class="tarjeta pad paso-g">\r
        <div class="paso-num">5</div>\r
        <div class="paso-cuerpo">\r
            <h2>Opcional: reporta tus propios problemas</h2>\r
            <p>Estos ejemplos se agregan donde tu app ya detecta algo raro. Todos son seguros: nunca lanzan excepciones ni detienen la app.</p>\r
            <div class="bloque-codigo"><button type="button" class="btn btn-mini" data-copiar-bloque="c-codigo">Copiar</button>\r
<pre id="c-codigo">// Un error atrapado con try/catch\r
try {\r
    descargarPuntos();\r
} catch (Exception e) {\r
    RigelTrace.capturar("Sincronizacion.descargarPuntos", e);\r
}\r
\r
// Un problema que NO es excepción (el código agrupa los casos iguales en el panel)\r
RigelTrace.capturarProblema("COORDENADAS_INVALIDAS", "PDV 123: latitud -0.18.0653");\r
\r
// Datos propios que viajan en los reportes siguientes (se ven en la ficha del error)\r
RigelTrace.setContexto("ruta", "R-12");\r
\r
// Una marca en el historial de pasos que viaja con el siguiente reporte\r
RigelTrace.marca("Entra al punto 123");</pre></div>\r
        </div>\r
    </li>\r
</ol>\r
\r
<section class="tarjeta pad">\r
    <h2 class="bloque-titulo">Qué captura sola y qué no</h2>\r
    <div class="tabla-wrap"><table class="tabla tabla-chica">\r
        <thead><tr><th>Qué</th><th>Cómo</th></tr></thead>\r
        <tbody>\r
            <tr><td>Cierres de la app (excepciones no atrapadas)</td><td><span class="chip estado-resuelto">Automático</span></td></tr>\r
            <tr><td>Congelamientos / ANR (la pantalla no responde)</td><td><span class="chip estado-resuelto">Automático</span></td></tr>\r
            <tr><td>Cierres del sistema (memoria, ahorro de batería, fallos nativos) · Android 11+</td><td><span class="chip estado-resuelto">Automático</span>, al abrir la app</td></tr>\r
            <tr><td>Últimas pantallas visitadas, equipo, versión, red y batería</td><td><span class="chip estado-resuelto">Automático</span>, en cada reporte</td></tr>\r
            <tr><td>Un error atrapado con <code>try/catch</code></td><td><span class="chip estado-en_revision">Manual</span> <code>RigelTrace.capturar(...)</code></td></tr>\r
            <tr><td>Un problema que no es excepción</td><td><span class="chip estado-en_revision">Manual</span> <code>RigelTrace.capturarProblema(...)</code></td></tr>\r
        </tbody>\r
    </table></div>\r
    <p class="muted small">Sin internet, los reportes se guardan en el celular (hasta 30) y se envían cuando vuelve la conexión. La librería no envía respuestas, contraseñas ni datos personales: solo el usuario que tú indiques y los datos del equipo.</p>\r
</section>\r
\r
<section class="tarjeta pad">\r
    <h2 class="bloque-titulo">Si algo no funciona</h2>\r
    <details class="problema"><summary>No aparece ningún reporte en el panel</summary>\r
        <ul>\r
            <li>Confirma que el celular tiene internet y que la cuenta del manifest existe y está activa (Ajustes).</li>\r
            <li>En Android Studio, abre <b>Logcat</b> y filtra por <code>RigelTrace</code>: si dice "Falta la URL del receptor", revisa el <code>rigeltrace.url</code>.</li>\r
            <li>Si el administrador puso la captura de esa cuenta <b>en pausa</b> (Ajustes), no llegará nada hasta que la encienda.</li>\r
            <li>Los reportes iguales se agrupan: busca el error, no un reporte por cada intento.</li>\r
        </ul></details>\r
    <details class="problema"><summary>A mi compañero le sale "Null extracted folder for artifact"</summary>\r
        <p>El archivo <code>.aar</code> no se subió a git. Haz <code>git add app/libs/<?php echo rt_h($aar); ?></code>, commit y push; tu compañero hace pull y sincroniza Gradle.</p></details>\r
    <details class="problema"><summary>"Could not read workspace metadata ... metadata.bin"</summary>\r
        <p>Es la caché de Gradle dañada, no tu código. Cierra Android Studio, ejecuta <code>gradlew --stop</code> y borra la carpeta\r
            <code>.gradle\\caches\\8.10.2\\transforms</code> de tu usuario; Gradle la reconstruye sola.</p></details>\r
    <details class="problema"><summary>Mi app tiene un servicio en otro proceso</summary>\r
        <p>El proceso <code>:location</code> ya está cubierto. Si tienes otro proceso con otro nombre, llama a <code>RigelTrace.init(this)</code> desde tu clase <code>Application</code>.</p></details>\r
    <details class="problema"><summary>Quiero apagar la captura sin publicar una versión nueva</summary>\r
        <p>Un administrador puede pausar la cuenta en <a href="ajustes.php">Ajustes</a>. Las apps lo notan al abrirse (hasta 6 horas después).</p></details>\r
</section>\r
\r
<section class="tarjeta pad">\r
    <h2 class="bloque-titulo">¿Tu proyecto no es Android?</h2>\r
    <p>Cualquier sistema puede enviar errores con una petición <code>POST</code> en JSON. Solo hace falta la <code>cuenta</code> y al menos uno de <code>excepcion</code>, <code>mensaje</code> o <code>stacktrace</code>:</p>\r
    <div class="bloque-codigo"><button type="button" class="btn btn-mini" data-copiar-bloque="c-curl">Copiar</button>\r
<pre id="c-curl">curl -X POST "<?php echo rt_h($url_receptor); ?>" \\\r
  -H "Content-Type: application/json" \\\r
  -d '{"cuenta":"<span class="v-cuenta"><?php echo rt_h($elegida); ?></span>","tipo":"CAPTURADO","excepcion":"ERROR_DE_EJEMPLO","mensaje":"Algo salió mal","usuario":"usuario1","huella":"0123456789abcdef0123456789abcdef"}'</pre></div>\r
    <p class="muted small">La respuesta trae <code>"estado":"1"</code> si se guardó. El contrato completo (todos los campos) está en <code>docs/CONTRATO_RECEPTOR.md</code>.</p>\r
</section>\r
\r
<script>\r
    // Los fragmentos se actualizan solos con la cuenta y el usuario que elijas arriba\r
    (function () {\r
        var sel = document.getElementById('sel-cuenta'), usu = document.getElementById('in-usuario');\r
        function poner(clase, valor) {\r
            var els = document.getElementsByClassName(clase);\r
            for (var i = 0; i < els.length; i++) { els[i].textContent = valor; }\r
        }\r
        if (sel) { sel.addEventListener('change', function () { poner('v-cuenta', sel.value); }); }\r
        if (usu) { usu.addEventListener('input', function () { poner('v-usuario', usu.value || 'MisPreferencias|User'); }); }\r
    })();\r
<\/script>\r
<?php rt_cierre_main(); ?>\r
</body>\r
</html>\r
`,__vite_glob_0_9=`<?php\r
/**\r
 * RigelTrace - estructura comun de las paginas del panel (menu lateral, barra superior, estilos).\r
 *\r
 * Uso en una pagina:\r
 *   require_once 'layout.php';\r
 *   rt_cabecera($db, 'Resumen', 'resumen');   // imprime <html>...<main>\r
 *   ... contenido ...\r
 *   rt_cierre_main();                           // cierra <main> y los contenedores\r
 *   ... (scripts opcionales) ...\r
 *   </body></html>\r
 */\r
\r
function rt_h($texto)\r
{\r
    return htmlspecialchars((string)$texto, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');\r
}\r
\r
/**\r
 * Condicion SQL que limita una consulta a las cuentas que puede ver el usuario.\r
 * Devuelve array(sql, tipos, valores): sql vacio = sin limite (admin). Ejemplo: "e.cuenta IN (?,?)".\r
 */\r
function rt_sql_cuentas($db, $columna = 'cuenta')\r
{\r
    $perm = rt_cuentas_permitidas($db);\r
    if ($perm === null) {\r
        return array('', '', array());\r
    }\r
    if (empty($perm)) {\r
        return array('1 = 0', '', array()); // sin cuentas asignadas: no ve nada\r
    }\r
    return array($columna . ' IN (' . implode(',', array_fill(0, count($perm), '?')) . ')', str_repeat('s', count($perm)), $perm);\r
}\r
\r
/** Grupos de errores "sin atender" (estado nuevo o sin estado) de las cuentas que ve el usuario. */\r
function rt_contar_sin_atender($db)\r
{\r
    list($sql_c, $tp, $vals) = rt_sql_cuentas($db, 'e.cuenta');\r
    $consulta = "SELECT COUNT(*) AS n FROM (SELECT e.cuenta, e.huella FROM errores e " .\r
        "LEFT JOIN error_estados s ON s.cuenta = e.cuenta AND s.huella = e.huella " .\r
        "WHERE (s.estado IS NULL OR s.estado = 'nuevo')" . ($sql_c !== '' ? " AND $sql_c" : '') .\r
        " GROUP BY e.cuenta, e.huella) g";\r
    $r = $tp !== '' ? $db->select($consulta, $tp, $vals) : $db->select($consulta);\r
    return !empty($r) ? (int)$r[0]['n'] : 0;\r
}\r
\r
/** Reportes recibidos hoy (de las cuentas que ve el usuario). */\r
function rt_contar_hoy($db)\r
{\r
    list($sql_c, $tp, $vals) = rt_sql_cuentas($db, 'cuenta');\r
    $consulta = "SELECT COUNT(*) AS n FROM errores WHERE fecha_servidor >= CURDATE()" . ($sql_c !== '' ? " AND $sql_c" : '');\r
    $r = $tp !== '' ? $db->select($consulta, $tp, $vals) : $db->select($consulta);\r
    return !empty($r) ? (int)$r[0]['n'] : 0;\r
}\r
\r
function rt_icono($nombre)\r
{\r
    $trazo = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';\r
    $iconos = array(\r
        'resumen' => '<path d="M3 11.5L12 4l9 7.5V20a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" ' . $trazo . '/>',\r
        'issues' => '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" ' . $trazo . '/>',\r
        'dispositivos' => '<rect x="6" y="2.5" width="12" height="19" rx="2.5" ' . $trazo . '/><path d="M10.5 18.5h3" ' . $trazo . '/>',\r
        'alertas' => '<path d="M6 17V11a6 6 0 1112 0v6l1.5 2h-15zM10 21h4" ' . $trazo . '/>',\r
        'usuarios' => '<circle cx="9" cy="8" r="3.2" ' . $trazo . '/><path d="M3 20c.6-3.4 3-5 6-5s5.4 1.6 6 5M16 5.5a3 3 0 010 5.6M18.5 15.3c1.6.7 2.5 2.1 2.8 4.2" ' . $trazo . '/>',\r
        'guia' => '<path d="M5 4.5A1.5 1.5 0 016.5 3H19v15H6.5A1.5 1.5 0 005 19.5zM5 19.5A1.5 1.5 0 006.5 21H19v-3M9 7.5h6M9 11h6" ' . $trazo . '/>',\r
        'ajustes' => '<circle cx="12" cy="12" r="3" ' . $trazo . '/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" ' . $trazo . '/>',\r
        'buscar' => '<circle cx="11" cy="11" r="6.5" ' . $trazo . '/><path d="M16 16l4.5 4.5" ' . $trazo . '/>',\r
        'campana' => '<path d="M6 17V11a6 6 0 1112 0v6l1.5 2h-15zM10 21h4" ' . $trazo . '/>',\r
    );\r
    $d = isset($iconos[$nombre]) ? $iconos[$nombre] : '';\r
    return '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">' . $d . '</svg>';\r
}\r
\r
/**\r
 * Imprime el principio de la pagina. $seccion: resumen | issues | usuarios | ajustes (para marcar el menu).\r
 * $extra_cabecera: HTML opcional dentro de <head>.\r
 */\r
function rt_cabecera($db, $titulo, $seccion, $extra_cabecera = '')\r
{\r
    $sin_atender = rt_contar_sin_atender($db);\r
    $hoy = rt_contar_hoy($db);\r
    $inicial = strtoupper(function_exists('mb_substr') ? mb_substr($_SESSION['username'], 0, 1, 'UTF-8') : substr($_SESSION['username'], 0, 1));\r
    $es_admin = rt_es_admin();\r
    $roles = array('admin' => 'Administrador', 'editor' => 'Editor', 'lector' => 'Lector');\r
    $rol_txt = isset($roles[rt_rol()]) ? $roles[rt_rol()] : '';\r
\r
    $menu = array(\r
        array('resumen', 'resumen.php', 'Resumen', true),\r
        array('issues', 'errores_app.php', 'Issues', true),\r
        array('dispositivos', '', 'Dispositivos', true),\r
        array('alertas', '', 'Alertas', true),\r
        array('guia', 'guia.php', 'Guía de integración', true),\r
        array('usuarios', 'usuarios.php', 'Usuarios', $es_admin),\r
        array('ajustes', 'ajustes.php', 'Ajustes', $es_admin),\r
    );\r
    $pestanas = array(\r
        array('resumen', 'resumen.php', 'Resumen', true),\r
        array('issues', 'errores_app.php', 'Issues', true),\r
        array('guia', 'guia.php', 'Guía', true),\r
        array('usuarios', 'usuarios.php', 'Usuarios', $es_admin),\r
        array('ajustes', 'ajustes.php', 'Ajustes', $es_admin),\r
    );\r
    ?>\r
<!DOCTYPE html>\r
<html lang="es">\r
<head>\r
<meta charset="utf-8">\r
<meta name="viewport" content="width=device-width, initial-scale=1">\r
<title>RigelTrace · <?php echo rt_h($titulo); ?></title>\r
<link rel="stylesheet" href="style.css?v=<?php echo (int)@filemtime(__DIR__ . '/style.css'); ?>">\r
<script src="panel.js?v=<?php echo (int)@filemtime(__DIR__ . '/panel.js'); ?>" defer><\/script>\r
<?php echo $extra_cabecera; ?>\r
</head>\r
<body>\r
<div class="app">\r
\r
    <aside class="side">\r
        <div class="brand">\r
            <span class="logo-circ">R</span>\r
            <span class="logo-caja">RigelTrace</span>\r
        </div>\r
        <div class="menu-titulo">MENÚ</div>\r
        <nav class="menu">\r
            <?php foreach ($menu as $m) {\r
                if (!$m[3]) { continue; }\r
                if ($m[1] === '') { ?>\r
                    <span class="deshabilitado" title="Próximamente"><?php echo rt_icono($m[0]); ?><span><?php echo rt_h($m[2]); ?></span><em>pronto</em></span>\r
                <?php } else { ?>\r
                    <a class="<?php echo $seccion === $m[0] ? 'activo' : ''; ?>" href="<?php echo rt_h($m[1]); ?>"><?php echo rt_icono($m[0]); ?><span><?php echo rt_h($m[2]); ?></span></a>\r
                <?php }\r
            } ?>\r
        </nav>\r
        <div class="side-resumen">\r
            <div class="anillo"><b><?php echo number_format($hoy, 0, ',', '.'); ?></b><small>HOY</small></div>\r
            <div class="side-resumen-txt">reportes recibidos hoy</div>\r
        </div>\r
        <div class="side-pie">\r
            <div class="usuario-caja">\r
                <a class="usuario-enlace" href="cuenta.php" title="Mi cuenta: cambiar usuario o contraseña" style="display:flex;align-items:center;gap:10px;color:inherit;text-decoration:none;min-width:0">\r
                <span class="avatar"><?php echo rt_h($inicial); ?></span>\r
                <span class="usuario-datos"><span class="usuario-nombre"><?php echo rt_h($_SESSION['username']); ?></span><small><?php echo rt_h($rol_txt); ?></small></span>\r
                </a>\r
                <a class="salir" href="logout.php" title="Cerrar sesión">Salir</a>\r
            </div>\r
        </div>\r
    </aside>\r
\r
    <div class="contenido">\r
        <header class="topbar">\r
            <nav class="pestanas">\r
                <?php foreach ($pestanas as $p) { if (!$p[3]) { continue; } ?>\r
                    <a class="<?php echo $seccion === $p[0] ? 'on' : ''; ?>" href="<?php echo rt_h($p[1]); ?>"><?php echo rt_h($p[2]); ?></a>\r
                <?php } ?>\r
            </nav>\r
            <div class="topbar-der">\r
                <a class="icono-btn" href="errores_app.php" title="Buscar errores"><?php echo rt_icono('buscar'); ?></a>\r
                <a class="icono-btn" href="errores_app.php?estado=nuevo" title="<?php echo (int)$sin_atender; ?> errores sin atender">\r
                    <?php echo rt_icono('campana'); ?><?php if ($sin_atender > 0) { ?><span class="insignia"><?php echo $sin_atender > 99 ? '99+' : (int)$sin_atender; ?></span><?php } ?>\r
                </a>\r
                <a class="avatar avatar-grande" href="cuenta.php" title="Mi cuenta" style="text-decoration:none"><?php echo rt_h($inicial); ?></a>\r
            </div>\r
        </header>\r
        <main class="main">\r
<?php\r
}\r
\r
/** Cierra <main> y los contenedores abiertos por rt_cabecera(). */\r
function rt_cierre_main()\r
{\r
    ?>\r
        </main>\r
    </div>\r
</div>\r
<?php\r
}\r
`,__vite_glob_0_10=`<?php\r
require_once 'auth.php';\r
rt_sesion_iniciar();\r
\r
$error = '';\r
\r
// Sin ningun usuario (ni en el archivo de configuracion ni en la tabla panel_usuarios) nadie podria entrar: se avisa\r
$sin_usuarios = (count(rt_usuarios()) === 0);\r
if ($sin_usuarios) {\r
    $db_login = rt_db_auth();\r
    if ($db_login !== null) {\r
        try {\r
            $n = $db_login->select('SELECT COUNT(*) AS n FROM panel_usuarios WHERE activo = 1');\r
            $sin_usuarios = empty($n) || (int)$n[0]['n'] === 0;\r
        } catch (\\Throwable $e) {\r
            // la tabla aun no existe\r
        }\r
    }\r
}\r
\r
if (!empty($_SESSION['username'])) {\r
    header('Location: resumen.php');\r
    exit;\r
}\r
\r
if (empty($_SESSION['rt_csrf'])) {\r
    $_SESSION['rt_csrf'] = bin2hex(random_bytes(16));\r
}\r
\r
if ($_SERVER['REQUEST_METHOD'] === 'POST') {\r
    $usuario = isset($_POST['usuario']) ? rt_normalizar_usuario($_POST['usuario']) : '';\r
    $clave = isset($_POST['clave']) ? (string)$_POST['clave'] : '';\r
    $token = isset($_POST['csrf']) ? (string)$_POST['csrf'] : '';\r
    $fallos = isset($_SESSION['rt_fallos']) ? (int)$_SESSION['rt_fallos'] : 0;\r
\r
    $datos = hash_equals($_SESSION['rt_csrf'], $token) ? rt_verificar($usuario, $clave) : null;\r
\r
    if ($datos === null) {\r
        $error = 'La página expiró. Intenta de nuevo.';\r
    } elseif ($datos !== false) {\r
        session_regenerate_id(true);\r
        $_SESSION['username'] = $datos['usuario'];\r
        $_SESSION['uid'] = $datos['uid'];\r
        $_SESSION['rol'] = $datos['rol'];\r
        $_SESSION['rt_ultimo'] = time();\r
        $_SESSION['rt_fallos'] = 0;\r
        unset($_SESSION['rt_csrf']);\r
        header('Location: resumen.php');\r
        exit;\r
    } else {\r
        $_SESSION['rt_fallos'] = $fallos + 1;\r
        sleep(min(5, 1 + $fallos)); // cada intento fallido tarda mas: frena adivinar claves\r
        $error = 'Usuario o contraseña incorrectos.';\r
    }\r
}\r
?>\r
<!DOCTYPE html>\r
<html lang="es">\r
<head>\r
<meta charset="utf-8">\r
<meta name="viewport" content="width=device-width, initial-scale=1">\r
<title>RigelTrace · Iniciar sesión</title>\r
<link rel="stylesheet" href="style.css?v=<?php echo (int)@filemtime(__DIR__ . '/style.css'); ?>">\r
</head>\r
<body class="login-body">\r
    <form class="login-caja tarjeta" method="post" action="login.php" autocomplete="on">\r
        <div class="brand">\r
            <span class="logo-circ">R</span>\r
            <span>RigelTrace</span>\r
        </div>\r
        <p class="muted">Inicia sesión para ver los errores de las apps.</p>\r
        <?php if ($error !== '') { ?><div class="login-error"><?php echo htmlspecialchars($error, ENT_QUOTES, 'UTF-8'); ?></div><?php } ?>\r
        <?php if ($sin_usuarios) { ?><div class="login-error">No hay usuarios: falta la clave <b>usuarios</b> en <b>config.local.php</b> o crear uno en la tabla <b>panel_usuarios</b>.</div><?php } ?>\r
        <input type="hidden" name="csrf" value="<?php echo htmlspecialchars($_SESSION['rt_csrf'], ENT_QUOTES, 'UTF-8'); ?>">\r
        <label>Usuario<input type="text" name="usuario" autocomplete="username" required autofocus></label>\r
        <label>Contraseña<input type="password" name="clave" autocomplete="current-password" required></label>\r
        <button type="submit" class="btn btn-primario">Entrar</button>\r
    </form>\r
</body>\r
</html>\r
`,__vite_glob_0_11=`<?php\r
require_once 'auth.php';\r
rt_sesion_iniciar();\r
$_SESSION = array();\r
if (ini_get('session.use_cookies')) {\r
    $p = session_get_cookie_params();\r
    setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'], $p['httponly']);\r
}\r
session_destroy();\r
header('Location: login.php');\r
exit;\r
`,__vite_glob_0_12=`/* RigelTrace - interactividad comun del panel (sin dependencias).\r
 *  - Globo de datos: cualquier elemento con data-tip="texto" lo muestra al pasar el mouse (o al tocarlo en el celular).\r
 *  - Leyendas que apagan/encienden una serie: <button data-alternar="b1" data-objetivo="id-del-grafico">.\r
 *  - Botones "Copiar" de bloques de codigo de la guia: <button data-copiar-bloque="id-del-bloque">.\r
 */\r
(function () {\r
    'use strict';\r
\r
    // ---------- Globo de datos\r
    var globo = document.createElement('div');\r
    globo.className = 'globo';\r
    globo.setAttribute('role', 'tooltip');\r
    globo.hidden = true;\r
    document.addEventListener('DOMContentLoaded', function () { document.body.appendChild(globo); });\r
\r
    function mover(ev) {\r
        var x = ev.clientX, y = ev.clientY;\r
        var w = globo.offsetWidth, h = globo.offsetHeight;\r
        var izq = Math.min(Math.max(8, x + 14), window.innerWidth - w - 8);\r
        var arr = y - h - 14 < 8 ? y + 18 : y - h - 14;\r
        globo.style.left = izq + 'px';\r
        globo.style.top = arr + 'px';\r
    }\r
    function buscar(el) {\r
        while (el && el !== document) {\r
            if (el.getAttribute && el.getAttribute('data-tip')) { return el; }\r
            el = el.parentNode;\r
        }\r
        return null;\r
    }\r
    document.addEventListener('mouseover', function (ev) {\r
        var el = buscar(ev.target);\r
        if (!el) { return; }\r
        globo.textContent = el.getAttribute('data-tip');\r
        globo.hidden = false;\r
        mover(ev);\r
    });\r
    document.addEventListener('mousemove', function (ev) { if (!globo.hidden) { mover(ev); } });\r
    document.addEventListener('mouseout', function (ev) {\r
        var el = buscar(ev.target);\r
        if (el && !el.contains(ev.relatedTarget)) { globo.hidden = true; }\r
    });\r
    // En pantallas tactiles: un toque muestra el globo un momento\r
    document.addEventListener('touchstart', function (ev) {\r
        var el = buscar(ev.target);\r
        if (!el || !ev.touches.length) { return; }\r
        globo.textContent = el.getAttribute('data-tip');\r
        globo.hidden = false;\r
        mover({ clientX: ev.touches[0].clientX, clientY: ev.touches[0].clientY });\r
        setTimeout(function () { globo.hidden = true; }, 1800);\r
    }, { passive: true });\r
\r
    // ---------- Leyendas que alternan una serie del grafico\r
    document.addEventListener('click', function (ev) {\r
        var b = ev.target.closest ? ev.target.closest('[data-alternar]') : null;\r
        if (!b) { return; }\r
        var objetivo = document.getElementById(b.getAttribute('data-objetivo'));\r
        if (!objetivo) { return; }\r
        var clase = 'oculta-' + b.getAttribute('data-alternar');\r
        var oculta = objetivo.classList.toggle(clase);\r
        b.classList.toggle('apagada', oculta);\r
    });\r
\r
    // ---------- Carrusel horizontal (cuentas en el Resumen): <button data-desplazar="1|-1" data-objetivo="id">\r
    document.addEventListener('click', function (ev) {\r
        var b = ev.target.closest ? ev.target.closest('[data-desplazar]') : null;\r
        if (!b) { return; }\r
        var c = document.getElementById(b.getAttribute('data-objetivo'));\r
        if (!c) { return; }\r
        c.scrollBy({ left: parseInt(b.getAttribute('data-desplazar'), 10) * c.clientWidth, behavior: 'smooth' });\r
    });\r
    // La rueda del mouse sobre el carrusel lo mueve de lado (solo si hay algo que desplazar)\r
    document.addEventListener('wheel', function (ev) {\r
        var c = ev.target.closest ? ev.target.closest('.minis, .pastillas-visor') : null;\r
        if (!c || c.scrollWidth <= c.clientWidth || Math.abs(ev.deltaY) < Math.abs(ev.deltaX)) { return; }\r
        var antes = c.scrollLeft;\r
        c.scrollLeft += ev.deltaY;\r
        if (c.scrollLeft !== antes) { ev.preventDefault(); }\r
    }, { passive: false });\r
\r
    // ---------- Copiar un bloque de texto (guia)\r
    document.addEventListener('click', function (ev) {\r
        var b = ev.target.closest ? ev.target.closest('[data-copiar-bloque]') : null;\r
        if (!b) { return; }\r
        var bloque = document.getElementById(b.getAttribute('data-copiar-bloque'));\r
        if (!bloque) { return; }\r
        var texto = bloque.innerText || bloque.textContent;\r
        var original = b.getAttribute('data-etq') || b.textContent;\r
        b.setAttribute('data-etq', original);\r
        function listo() { b.textContent = '¡Copiado!'; setTimeout(function () { b.textContent = original; }, 1500); }\r
        if (navigator.clipboard && navigator.clipboard.writeText) {\r
            navigator.clipboard.writeText(texto).then(listo, function () { copiarViejo(texto); listo(); });\r
        } else { copiarViejo(texto); listo(); }\r
    });\r
    function copiarViejo(texto) {\r
        var t = document.createElement('textarea');\r
        t.value = texto; t.style.position = 'fixed'; t.style.opacity = '0';\r
        document.body.appendChild(t); t.select();\r
        try { document.execCommand('copy'); } catch (e) { /* nada */ }\r
        document.body.removeChild(t);\r
    }\r
})();\r
`,__vite_glob_0_13=`<?php\r
/**\r
 * RigelTrace - Resumen: indicadores y graficos de un vistazo (solo de las cuentas que puede ver el usuario).\r
 * Filtros: cuenta y rango de dias (7, 14 o 30). Los graficos son interactivos: globo con el dato y clic para abrir los errores.\r
 */\r
\r
require_once 'auth.php';\r
rt_requerir_login();\r
\r
require_once 'DataSource.php';\r
require_once 'layout.php';\r
require_once 'graficos.php';\r
$db = new \\Phppot\\DataSource();\r
\r
// ---- Filtros\r
$cuentas = array();\r
$cuentas_perm = rt_cuentas_permitidas($db);\r
foreach ((array)$db->select('SELECT cuenta, nombre FROM cuentas WHERE activa = 1 ORDER BY nombre') as $c) {\r
    if ($cuentas_perm === null || in_array($c['cuenta'], $cuentas_perm, true)) { $cuentas[$c['cuenta']] = $c['nombre']; }\r
}\r
$f_cuenta = isset($_GET['cuenta']) ? strtolower(trim($_GET['cuenta'])) : '';\r
if (!isset($cuentas[$f_cuenta])) { $f_cuenta = ''; }\r
$dias_n = isset($_GET['dias']) ? (int)$_GET['dias'] : 7;\r
if (!in_array($dias_n, array(7, 14, 30), true)) { $dias_n = 7; }\r
$tiene_sub = !empty($db->select("SHOW COLUMNS FROM errores LIKE 'subcuenta'"));\r
\r
/**\r
 * Ejecuta una consulta limitada a las cuentas del usuario (y a la cuenta elegida en el filtro). El marcador de la consulta\r
 * (un comentario con la letra P) se reemplaza por " AND cuenta IN (...)"; debe quedar DESPUES de los parametros propios de la consulta.\r
 */\r
function rs_consultar($db, $sql, $tipos = '', $vals = array(), $col = 'cuenta')\r
{\r
    global $f_cuenta;\r
    list($sql_c, $tp, $vv) = rt_sql_cuentas($db, $col);\r
    $extra = $sql_c !== '' ? ' AND ' . $sql_c : '';\r
    if ($f_cuenta !== '') {\r
        $extra .= ' AND ' . $col . ' = ?';\r
        $tp .= 's';\r
        $vv[] = $f_cuenta;\r
    }\r
    $sql = str_replace('/*P*/', $extra, $sql);\r
    $tipos .= $tp;\r
    $vals = array_merge($vals, $vv);\r
    try {\r
        $r = $tipos !== '' ? $db->select($sql, $tipos, $vals) : $db->select($sql);\r
    } catch (\\Throwable $e) {\r
        $r = array();\r
    }\r
    return empty($r) ? array() : $r;\r
}\r
\r
function rs_num($filas, $campo = 'n')\r
{\r
    return !empty($filas) ? (int)$filas[0][$campo] : 0;\r
}\r
\r
$dias_es = array('Dom', 'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab');\r
\r
// ---- Reportes y usuarios por dia (el ultimo dia es hoy)\r
$dias = array();\r
for ($i = $dias_n; $i >= 0; $i--) {\r
    $t = strtotime("-$i day");\r
    $dias[date('Y-m-d', $t)] = array('etq' => date('d/m', $t), 'fecha' => date('Y-m-d', $t), 'dia' => $dias_es[(int)date('w', $t)] . ($dias_n > 7 ? ' ' . date('j', $t) : ''), 'rep' => 0, 'usu' => 0, 'mostrar' => true);\r
}\r
$f = rs_consultar($db,\r
    "SELECT DATE(fecha_servidor) AS d, COUNT(*) AS rep, COUNT(DISTINCT NULLIF(usuario, '')) AS usu FROM errores " .\r
    "WHERE fecha_servidor >= (CURDATE() - INTERVAL " . (int)$dias_n . " DAY) /*P*/ GROUP BY DATE(fecha_servidor)");\r
foreach ($f as $fila) {\r
    if (isset($dias[$fila['d']])) {\r
        $dias[$fila['d']]['rep'] = (int)$fila['rep'];\r
        $dias[$fila['d']]['usu'] = (int)$fila['usu'];\r
    }\r
}\r
$dias_v = array_values($dias);\r
$cuantos = count($dias_v);\r
$salto_etq = max(1, (int)ceil($cuantos / 8));\r
foreach ($dias_v as $i => $d) { $dias_v[$i]['mostrar'] = ($i % $salto_etq === 0) || $i === $cuantos - 1; }\r
// la grafica de area usa los ultimos N dias (sin el dia de arranque)\r
$dias_area = array_slice($dias_v, 1);\r
foreach ($dias_area as $i => $d) {\r
    $dias_area[$i]['dia'] = $dias_n > 7 ? ($i % $salto_etq === 0 || $i === count($dias_area) - 1 ? $d['dia'] : '') : $d['dia'];\r
}\r
$hoy_n = $dias_v[$cuantos - 1]['rep'];\r
$ayer_n = $dias_v[$cuantos - 2]['rep'];\r
$usuarios_hoy = $dias_v[$cuantos - 1]['usu'];\r
$total_rango = 0;\r
foreach ($dias_area as $d) { $total_rango += $d['rep']; }\r
\r
// ---- Estado de los errores agrupados\r
$total_grupos = rs_num(rs_consultar($db, "SELECT COUNT(*) AS n FROM (SELECT cuenta, huella FROM errores WHERE 1 = 1 /*P*/ GROUP BY cuenta, huella) g"));\r
$grupos_cerrados = rs_num(rs_consultar($db,\r
    "SELECT COUNT(*) AS n FROM (SELECT e.cuenta, e.huella FROM errores e JOIN error_estados s ON s.cuenta = e.cuenta AND s.huella = e.huella " .\r
    "WHERE s.estado IN ('resuelto','ignorado') /*P*/ GROUP BY e.cuenta, e.huella) g", '', array(), 'e.cuenta'));\r
$sin_atender = rs_num(rs_consultar($db,\r
    "SELECT COUNT(*) AS n FROM (SELECT e.cuenta, e.huella FROM errores e LEFT JOIN error_estados s ON s.cuenta = e.cuenta AND s.huella = e.huella " .\r
    "WHERE (s.estado IS NULL OR s.estado = 'nuevo') /*P*/ GROUP BY e.cuenta, e.huella) g", '', array(), 'e.cuenta'));\r
$pct = function ($a, $b) { return $b > 0 ? round(100 * $a / $b) : 0; };\r
$pct_cerrados = $pct($grupos_cerrados, $total_grupos);\r
$pct_sin_atender = $pct($sin_atender, $total_grupos);\r
\r
// ---- Por tipo y por cuenta (o por subcuenta si ya se eligio una cuenta)\r
$tipos_nombre = array('CRASH' => 'Cierres inesperados', 'CAPTURADO' => 'Errores capturados', 'ANR' => 'Congelamientos (ANR)', 'TECLADO' => 'Teclado', 'SALIDA' => 'Cierres del sistema');\r
$desde_rango = "fecha_servidor >= (CURDATE() - INTERVAL " . (int)$dias_n . " DAY)";\r
$por_tipo = rs_consultar($db, "SELECT tipo, COUNT(*) AS n FROM errores WHERE $desde_rango /*P*/ GROUP BY tipo ORDER BY n DESC");\r
$total_tipo = 0;\r
foreach ($por_tipo as $t) { $total_tipo += (int)$t['n']; }\r
if ($f_cuenta !== '' && $tiene_sub) {\r
    $titulo_reparto = 'Por subcuenta';\r
    $por_cuenta = rs_consultar($db, "SELECT subcuenta AS clave, COALESCE(NULLIF(subcuenta, ''), '(sin subcuenta)') AS nombre, COUNT(*) AS n FROM errores " .\r
        "WHERE $desde_rango /*P*/ GROUP BY subcuenta ORDER BY MAX(fecha_servidor) DESC, n DESC LIMIT 30");\r
    $es_sub = true;\r
} else {\r
    $titulo_reparto = 'Por cuenta';\r
    $por_cuenta = rs_consultar($db, "SELECT e.cuenta AS clave, COALESCE(c.nombre, e.cuenta) AS nombre, COUNT(*) AS n FROM errores e LEFT JOIN cuentas c ON c.cuenta = e.cuenta " .\r
        "WHERE e." . $desde_rango . " /*P*/ GROUP BY e.cuenta, c.nombre ORDER BY MAX(e.fecha_servidor) DESC, n DESC LIMIT 30", '', array(), 'e.cuenta');\r
    $es_sub = false;\r
}\r
$total_rango_n = rs_num(rs_consultar($db, "SELECT COUNT(*) AS n FROM errores WHERE $desde_rango /*P*/"));\r
\r
// ---- Ultimos errores (2 grupos mas recientes)\r
$ultimos = rs_consultar($db,\r
    "SELECT cuenta, huella, excepcion, tipo, MAX(mensaje) AS mensaje, MAX(id) AS ultimo, MAX(fecha_servidor) AS cuando FROM errores WHERE 1 = 1 /*P*/ " .\r
    "GROUP BY cuenta, huella, excepcion, tipo ORDER BY ultimo DESC LIMIT 2");\r
\r
// Titulo legible de un error reciente: "SALIDA" solo no dice nada; se muestra el motivo si el mensaje lo trae\r
function rs_titulo($u)\r
{\r
    $exc = trim((string)$u['excepcion']);\r
    if ($u['tipo'] === 'SALIDA' || $exc === '' || $exc === $u['tipo']) {\r
        $m = (string)$u['mensaje'];\r
        if (preg_match('/se cerro por:\\s*([^(]+)/i', $m, $r)) { $m = 'Cierre del sistema: ' . trim($r[1]); }\r
        elseif ($m === '') { $m = $exc !== '' ? $exc : 'Error sin nombre'; }\r
        return function_exists('mb_substr') ? mb_substr($m, 0, 44, 'UTF-8') : substr($m, 0, 44);\r
    }\r
    return function_exists('mb_substr') ? mb_substr($exc, 0, 44, 'UTF-8') : substr($exc, 0, 44);\r
}\r
\r
$colores_tipo = array('#7c8cff', '#ff6b8b', '#ffc857', '#37d6a0', '#9aa3c7');\r
$tendencia_hoy = $hoy_n - $ayer_n;\r
$q_base = array_filter(array('cuenta' => $f_cuenta));\r
\r
rt_cabecera($db, 'Resumen', 'resumen');\r
?>\r
<header class="encabezado">\r
    <div class="titulo-fila">\r
        <h1>Resumen</h1>\r
        <span class="pildora">Últimos <?php echo (int)$dias_n; ?> días</span>\r
    </div>\r
    <form class="acciones filtros-resumen" method="get" action="resumen.php">\r
        <select name="cuenta" aria-label="Cuenta" onchange="this.form.submit()">\r
            <option value="">Todas las cuentas</option>\r
            <?php foreach ($cuentas as $k => $nombre) { ?><option value="<?php echo rt_h($k); ?>" <?php echo $f_cuenta === $k ? 'selected' : ''; ?>><?php echo rt_h($nombre); ?></option><?php } ?>\r
        </select>\r
        <select name="dias" aria-label="Rango" onchange="this.form.submit()">\r
            <?php foreach (array(7 => '7 días', 14 => '14 días', 30 => '30 días') as $k => $v) { ?><option value="<?php echo $k; ?>" <?php echo $dias_n === $k ? 'selected' : ''; ?>><?php echo $v; ?></option><?php } ?>\r
        </select>\r
        <a class="btn btn-ghost" href="<?php echo rt_h('resumen.php?' . http_build_query(array_filter(array('cuenta' => $f_cuenta, 'dias' => $dias_n)))); ?>">Actualizar</a>\r
        <a class="btn btn-primario" href="<?php echo rt_h('errores_app.php' . ($f_cuenta !== '' ? '?cuenta=' . urlencode($f_cuenta) : '')); ?>">Ver todos los errores</a>\r
    </form>\r
</header>\r
\r
<div class="rejilla-res">\r
\r
    <!-- Fila 1 -->\r
    <section class="tarjeta c-barras" id="graf-barras">\r
        <div class="tj-cab"><h3>Reportes por día</h3>\r
            <span class="leyenda"><button type="button" class="leyenda-btn" data-alternar="b1" data-objetivo="graf-barras"><i class="pt-a"></i>Reportes</button>\r
                <button type="button" class="leyenda-btn" data-alternar="b2" data-objetivo="graf-barras"><i class="pt-b"></i>Usuarios</button></span></div>\r
        <?php echo rt_g_barras($dias_v, $f_cuenta); ?>\r
        <div class="g-eje-pie muted small">Haz clic en un día para ver sus reportes</div>\r
    </section>\r
\r
    <section class="tarjeta c-anillos">\r
        <div class="anillo-par">\r
            <div>\r
                <?php echo rt_g_anillo($pct_cerrados, '#b6a2ff', '#6c7bff', 104, null,\r
                    'errores_app.php?' . http_build_query(array_merge($q_base, array('estado' => 'resuelto'))),\r
                    $grupos_cerrados . ' de ' . $total_grupos . ' errores resueltos o ignorados'); ?>\r
                <p>Errores resueltos o ignorados<br><span class="muted"><?php echo (int)$grupos_cerrados; ?> de <?php echo (int)$total_grupos; ?></span></p>\r
            </div>\r
            <div>\r
                <?php echo rt_g_anillo($pct_sin_atender, '#7ae5b3', '#27c08a', 104, null,\r
                    'errores_app.php?' . http_build_query(array_merge($q_base, array('estado' => 'nuevo'))),\r
                    $sin_atender . ' de ' . $total_grupos . ' errores sin atender'); ?>\r
                <p>Sin atender (nuevos)<br><span class="muted"><?php echo (int)$sin_atender; ?> de <?php echo (int)$total_grupos; ?></span></p>\r
            </div>\r
        </div>\r
    </section>\r
\r
    <section class="c-ultimos">\r
        <?php if (empty($ultimos)) { ?>\r
            <div class="mini-fila"><span class="punto verde"></span><div><b>Sin errores todavía</b><small>Cuando lleguen reportes aparecerán aquí</small></div></div>\r
        <?php } foreach ($ultimos as $k => $u) {\r
            $url = 'errores_app.php?' . http_build_query(array('huella' => $u['huella'], 'cuenta' => $u['cuenta'])); ?>\r
            <a class="mini-fila clic" href="<?php echo rt_h($url); ?>" data-tip="Abrir este error">\r
                <span class="punto <?php echo $k === 0 ? 'verde' : 'amarillo'; ?>"></span>\r
                <div><b><?php echo rt_h(rs_titulo($u)); ?></b>\r
                    <small><?php echo rt_h(isset($cuentas[$u['cuenta']]) ? $cuentas[$u['cuenta']] : $u['cuenta']); ?> · <?php echo rt_h(date('d-m-Y H:i', strtotime($u['cuando']))); ?></small></div>\r
                <span class="redondo <?php echo $k === 0 ? 'verde' : 'amarillo'; ?>">\r
                    <svg viewBox="0 0 24 24" width="16" height="16"><path d="M7 17L17 7M9 7h8v8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>\r
                </span>\r
            </a>\r
        <?php } ?>\r
    </section>\r
\r
    <!-- Fila 2 (los indicadores de responsable / revisados estan ocultos por ahora) -->\r
    <section class="tarjeta c-minis">\r
        <div class="tj-cab"><h3><?php echo rt_h($titulo_reparto); ?></h3>\r
            <?php if (count($por_cuenta) > 3) { ?><span class="carrusel-ctl"><button type="button" class="carrusel-btn" data-desplazar="-1" data-objetivo="carrusel-cuentas" aria-label="Anteriores">‹</button><button type="button" class="carrusel-btn" data-desplazar="1" data-objetivo="carrusel-cuentas" aria-label="Siguientes">›</button></span><?php } ?></div>\r
        <?php if (empty($por_cuenta)) { ?><p class="muted">Sin reportes en este rango.</p><?php } else { ?>\r
        <div class="minis" id="carrusel-cuentas">\r
            <?php $paletas = array(array('#b6a2ff', '#6c7bff'), array('#ff9bb3', '#ff6b8b'), array('#7ae5b3', '#27c08a'), array('#ffd27a', '#ffa530'), array('#8fe0ff', '#35a8e8'), array('#e3a6ff', '#b25de8'));\r
            foreach ($por_cuenta as $i => $c) {\r
                $pal = $paletas[$i % count($paletas)];\r
                $url = 'errores_app.php?' . http_build_query($es_sub ? array('cuenta' => $f_cuenta, 'subcuenta' => $c['clave']) : array('cuenta' => $c['clave'])); ?>\r
                <div class="mini-cuenta">\r
                    <?php echo rt_g_anillo($total_rango_n > 0 ? 100 * $c['n'] / $total_rango_n : 0, $pal[0], $pal[1], 78, number_format((int)$c['n'], 0, ',', '.'), $url,\r
                        $c['nombre'] . ': ' . (int)$c['n'] . ' reportes (' . ($total_rango_n > 0 ? round(100 * $c['n'] / $total_rango_n) : 0) . '%)'); ?>\r
                    <small><?php echo rt_h($c['nombre']); ?></small>\r
                </div>\r
            <?php } ?>\r
        </div>\r
        <?php if (count($por_cuenta) > 3) { ?><div class="muted small carrusel-pista">Desliza o usa las flechas para ver las otras <?php echo $es_sub ? 'subcuentas' : 'cuentas'; ?> (<?php echo count($por_cuenta); ?>)</div><?php } ?>\r
        <?php } ?>\r
    </section>\r
    <section class="tarjeta c-tipos">\r
        <div class="tj-cab"><h3>Por tipo de error</h3><svg viewBox="0 0 24 24" width="20" height="20" class="ico-gris"><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></div>\r
        <?php if (empty($por_tipo)) { ?><p class="muted">Sin datos en este rango.</p><?php } ?>\r
        <?php foreach (array_slice($por_tipo, 0, 5) as $i => $t) {\r
            $url = 'errores_app.php?' . http_build_query(array_merge($q_base, array('tipo' => $t['tipo'], 'desde' => date('Y-m-d', strtotime('-' . (int)$dias_n . ' day'))))); ?>\r
            <a class="fila-tipo clic" href="<?php echo rt_h($url); ?>" data-tip="<?php echo (int)$t['n']; ?> reportes">\r
                <span class="punto" style="background:<?php echo $colores_tipo[$i % 5]; ?>"></span>\r
                <span><?php echo rt_h(isset($tipos_nombre[$t['tipo']]) ? $tipos_nombre[$t['tipo']] : $t['tipo']); ?></span>\r
                <b><?php echo $total_tipo > 0 ? round(100 * $t['n'] / $total_tipo) : 0; ?>%</b></a>\r
        <?php } ?>\r
    </section>\r
\r
    <section class="tarjeta c-area">\r
        <div class="tj-cab"><span class="muted">Reportes de los últimos <?php echo (int)$dias_n; ?> días</span><b class="grande"><?php echo number_format($total_rango, 0, ',', '.'); ?></b></div>\r
        <?php echo rt_g_area($dias_area, $f_cuenta); ?>\r
    </section>\r
\r
    <!-- Fila 3 -->\r
    <section class="c-pastillas">\r
        <?php\r
        $paletas2 = array(array('#7ae5b3', '#27c08a'), array('#ff9bb3', '#ff6b8b'), array('#b6a2ff', '#7a5cf5'), array('#ffd27a', '#ffa530'), array('#8fe0ff', '#35a8e8'), array('#e3a6ff', '#b25de8'));\r
        $items = array(); $leyendas = array();\r
        foreach ($por_cuenta as $i => $c) {\r
            $pal = $paletas2[$i % count($paletas2)];\r
            $url = 'errores_app.php?' . http_build_query($es_sub ? array('cuenta' => $f_cuenta, 'subcuenta' => $c['clave']) : array('cuenta' => $c['clave']));\r
            $items[] = array((int)$c['n'], $pal[0], $pal[1], $url, $c['nombre'] . ': ' . (int)$c['n'] . ' reportes');\r
            $leyendas[] = array($pal[1], $c['nombre']);\r
        }\r
        if (!empty($items)) { ?>\r
            <div class="pastillas-zona">\r
                <div class="pastillas-col">\r
                    <div class="pastillas-visor" id="carrusel-pastillas"><?php echo rt_g_pastillas($items); ?></div>\r
                    <?php if (count($items) > 3) { ?><span class="carrusel-ctl"><button type="button" class="carrusel-btn" data-desplazar="-1" data-objetivo="carrusel-pastillas" aria-label="Anteriores">‹</button><button type="button" class="carrusel-btn" data-desplazar="1" data-objetivo="carrusel-pastillas" aria-label="Siguientes">›</button></span><?php } ?>\r
                </div>\r
                <ul class="leyenda-lista">\r
                    <?php foreach ($leyendas as $l) { ?><li><i style="background:<?php echo $l[0]; ?>"></i><span><?php echo rt_h($l[1]); ?></span></li><?php } ?>\r
                </ul>\r
            </div>\r
        <?php } ?>\r
    </section>\r
    <section class="tarjeta c-stats">\r
        <div class="stat">\r
            <small>REPORTES HOY</small>\r
            <div class="stat-num"><?php echo number_format($hoy_n, 0, ',', '.'); ?>\r
                <span class="flecha <?php echo $tendencia_hoy > 0 ? 'sube' : ($tendencia_hoy < 0 ? 'baja' : ''); ?>"><?php echo $tendencia_hoy > 0 ? '↑' : ($tendencia_hoy < 0 ? '↓' : '·'); ?></span>\r
                <em><?php echo $tendencia_hoy > 0 ? '+' : ''; ?><?php echo (int)$tendencia_hoy; ?> vs ayer</em></div>\r
            <a class="btn btn-verde" href="<?php echo rt_h('errores_app.php?' . http_build_query(array_merge($q_base, array('vista' => 'eventos', 'desde' => date('Y-m-d'))))); ?>">Ver eventos</a>\r
        </div>\r
        <div class="stat">\r
            <small>USUARIOS AFECTADOS HOY</small>\r
            <div class="stat-num"><?php echo number_format($usuarios_hoy, 0, ',', '.'); ?></div>\r
            <a class="btn btn-verde" href="<?php echo rt_h('errores_app.php?' . http_build_query(array_merge($q_base, array('estado' => 'nuevo')))); ?>">Ver nuevos</a>\r
        </div>\r
    </section>\r
\r
</div>\r
<?php rt_cierre_main(); ?>\r
</body>\r
</html>\r
`,__vite_glob_0_14=`/* RigelTrace - panel de errores. Estilo "liquid glass": fondo oscuro con luces difusas y paneles de vidrio translucido\r
   (desenfoque + borde de luz). Acentos: azul Rigel (principal), naranja calido (activo / destacados), verde, rosa y amarillo.\r
   Sin dependencias externas. Los nombres de las clases no cambian entre temas. */\r
\r
:root {\r
    --fondo: #070b18;\r
    --vidrio: rgba(255, 255, 255, .065);\r
    --vidrio-2: rgba(255, 255, 255, .11);\r
    --vidrio-hundido: rgba(4, 7, 20, .42);\r
    --borde: rgba(255, 255, 255, .15);\r
    --borde-fuerte: rgba(255, 255, 255, .26);\r
    --texto: #eef1ff;\r
    --suave: rgba(214, 221, 255, .62);\r
    --acento: #6f8bff;\r
    --acento-2: #8a6bff;\r
    --naranja: #ff8a4c;\r
    --rosa: #ff6b8b;\r
    --verde: #37d6a0;\r
    --amarillo: #ffc857;\r
    --rojo: #ff6b7f;\r
    --ambar: #ffb347;\r
    --radio: 14px;\r
    --desenfoque: blur(24px) saturate(165%);\r
    --brillo: inset 0 1px 0 rgba(255, 255, 255, .22), inset 0 -1px 0 rgba(255, 255, 255, .04);\r
    --sombra: 0 14px 40px rgba(0, 0, 0, .38);\r
}\r
\r
* { box-sizing: border-box; }\r
\r
html, body { margin: 0; }\r
\r
body {\r
    min-height: 100vh;\r
    background:\r
        radial-gradient(900px 620px at 6% -4%, rgba(70, 100, 255, .55), transparent 62%),\r
        radial-gradient(760px 560px at 96% 6%, rgba(28, 214, 196, .26), transparent 62%),\r
        radial-gradient(620px 420px at 52% 4%, rgba(255, 170, 90, .20), transparent 60%),\r
        radial-gradient(900px 700px at 86% 104%, rgba(255, 110, 60, .40), transparent 62%),\r
        radial-gradient(760px 560px at -2% 100%, rgba(140, 100, 255, .32), transparent 62%),\r
        var(--fondo);\r
    background-attachment: fixed;\r
    color: var(--texto);\r
    font: 14px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;\r
    color-scheme: dark;\r
}\r
\r
a { color: inherit; text-decoration: none; }\r
a:hover { color: #fff; }\r
\r
.mono { font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; font-size: 12px; }\r
code { font-family: ui-monospace, "Cascadia Mono", Consolas, monospace; font-size: .92em; background: rgba(255, 255, 255, .09); border-radius: 6px; padding: 1px 6px; color: #ffd9bf; }\r
.muted { color: var(--suave); }\r
.small { font-size: 12px; }\r
.rojo { color: var(--rojo); }\r
\r
/* ---------- Estructura ---------- */\r
.app { display: flex; min-height: 100vh; padding: 16px; gap: 6px; }\r
\r
.side {\r
    width: 236px;\r
    flex: 0 0 236px;\r
    background: linear-gradient(160deg, rgba(255, 255, 255, .12), rgba(255, 255, 255, .04));\r
    -webkit-backdrop-filter: var(--desenfoque); backdrop-filter: var(--desenfoque);\r
    border: 1px solid var(--borde);\r
    box-shadow: var(--sombra), var(--brillo);\r
    border-radius: 28px;\r
    display: flex;\r
    flex-direction: column;\r
    padding: 20px 14px 16px;\r
    position: sticky;\r
    top: 16px;\r
    height: calc(100vh - 32px);\r
    overflow-y: auto;\r
}\r
\r
.brand { display: flex; align-items: center; gap: 10px; font-size: 18px; font-weight: 700; padding: 2px 6px 18px; color: #fff; }\r
.logo-circ { width: 38px; height: 38px; border-radius: 50%; background: radial-gradient(circle at 30% 25%, #ffc08a, #ff7a3c 70%); display: grid; place-items: center; font-weight: 800; color: #fff; box-shadow: 0 6px 18px rgba(255, 122, 60, .55), inset 0 1px 0 rgba(255, 255, 255, .5); flex: 0 0 38px; }\r
.logo-caja { border: 1.5px solid rgba(255, 170, 110, .8); border-radius: 6px; padding: 3px 10px; font-size: 15px; letter-spacing: .02em; }\r
\r
.menu-titulo { font-size: 11px; font-weight: 700; letter-spacing: .12em; padding: 6px 12px 8px; color: var(--suave); }\r
.menu { display: flex; flex-direction: column; gap: 3px; padding: 0; }\r
.menu a, .menu .deshabilitado {\r
    display: flex; align-items: center; gap: 12px;\r
    padding: 9px 10px; border-radius: 16px; color: var(--suave); border: 1px solid transparent;\r
}\r
.menu svg { flex: 0 0 34px; width: 34px; height: 34px; padding: 7px; border-radius: 50%; background: rgba(255, 255, 255, .07); }\r
.menu a:hover { background: rgba(255, 255, 255, .07); color: #fff; }\r
.menu a.activo { background: rgba(255, 255, 255, .11); border-color: var(--borde); color: #fff; font-weight: 600; box-shadow: var(--brillo); }\r
.menu a.activo svg { background: linear-gradient(135deg, #ffa56a, #ff6f3a); color: #fff; box-shadow: 0 5px 16px rgba(255, 111, 58, .55); }\r
.menu .deshabilitado { opacity: .5; cursor: default; }\r
.menu em { margin-left: auto; font-style: normal; font-size: 10px; border: 1px solid var(--borde); border-radius: 99px; padding: 0 6px; }\r
\r
.side-resumen { margin-top: 14px; background: var(--vidrio-hundido); border: 1px solid var(--borde); border-radius: 22px; padding: 16px 10px 12px; text-align: center; box-shadow: inset 0 1px 0 rgba(255, 255, 255, .08); }\r
.anillo { width: 92px; height: 92px; margin: 0 auto 8px; border-radius: 50%; border: 6px solid rgba(255, 255, 255, .13); border-top-color: var(--naranja); border-right-color: var(--naranja); display: grid; place-content: center; box-shadow: 0 0 22px rgba(255, 138, 76, .25); }\r
.anillo b { font-size: 20px; line-height: 1; }\r
.anillo small { font-size: 10px; letter-spacing: .06em; color: var(--suave); }\r
.side-resumen-txt { font-size: 11px; color: var(--suave); }\r
\r
.side-pie { margin-top: auto; padding-top: 14px; }\r
.usuario-caja { display: flex; align-items: center; gap: 10px; padding: 4px 6px; min-width: 0; }\r
.avatar { width: 32px; height: 32px; border-radius: 50%; background: radial-gradient(circle at 30% 25%, #ffc08a, #ff7a3c 75%); display: grid; place-items: center; font-weight: 700; flex: 0 0 32px; color: #fff; box-shadow: inset 0 1px 0 rgba(255, 255, 255, .45); }\r
.usuario-datos { display: flex; flex-direction: column; min-width: 0; line-height: 1.2; }\r
.usuario-datos small { font-size: 11px; color: var(--suave); }\r
.usuario-nombre { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\r
\r
.contenido { flex: 1; min-width: 0; padding: 4px 18px 40px 22px; }\r
.main { min-width: 0; }\r
\r
/* ---------- Barra superior ---------- */\r
.topbar { display: flex; justify-content: space-between; align-items: center; gap: 14px; padding: 12px 0 22px; flex-wrap: wrap; }\r
.pestanas { display: flex; gap: 6px; flex-wrap: wrap; padding: 5px; border-radius: 99px; background: var(--vidrio); border: 1px solid var(--borde); -webkit-backdrop-filter: var(--desenfoque); backdrop-filter: var(--desenfoque); box-shadow: var(--brillo); }\r
.pestanas a { color: var(--suave); padding: 7px 18px; border-radius: 99px; font-size: 14px; }\r
.pestanas a:hover { color: #fff; }\r
.pestanas a.on { color: #fff; font-weight: 600; background: linear-gradient(135deg, rgba(255, 255, 255, .20), rgba(255, 255, 255, .08)); box-shadow: var(--brillo), 0 4px 14px rgba(0, 0, 0, .25); }\r
.topbar-der { display: flex; align-items: center; gap: 12px; }\r
.icono-btn { position: relative; width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; color: #fff; background: var(--vidrio); border: 1px solid var(--borde); -webkit-backdrop-filter: var(--desenfoque); backdrop-filter: var(--desenfoque); box-shadow: var(--brillo); }\r
.icono-btn:hover { background: var(--vidrio-2); color: #fff; }\r
.insignia { position: absolute; top: -4px; right: -4px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 99px; background: linear-gradient(135deg, #ff9b5c, #ff5a3c); color: #fff; font-size: 10px; font-weight: 700; display: grid; place-items: center; box-shadow: 0 3px 10px rgba(255, 90, 60, .55); }\r
.avatar-grande { width: 42px; height: 42px; flex: 0 0 42px; }\r
\r
/* ---------- Encabezado y filtros ---------- */\r
.encabezado { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 20px; }\r
.titulo-fila { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }\r
h1 { margin: 0; font-size: 30px; font-weight: 700; letter-spacing: -.01em; color: #fff; }\r
h2, h3 { margin: 0; }\r
.pildora { background: var(--vidrio); border: 1px solid var(--borde); border-radius: 99px; padding: 3px 12px; font-size: 12px; color: var(--suave); }\r
.pildora-nuevo { color: #ffd08a; background: rgba(255, 179, 71, .14); border-color: rgba(255, 179, 71, .4); }\r
\r
.acciones { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }\r
.tabs { display: inline-flex; border-radius: 99px; overflow: hidden; background: var(--vidrio-hundido); border: 1px solid var(--borde); padding: 3px; }\r
.tabs a { padding: 6px 16px; color: var(--suave); border-radius: 99px; }\r
.tabs a.on { background: linear-gradient(135deg, rgba(255, 255, 255, .22), rgba(255, 255, 255, .09)); color: #fff; font-weight: 600; box-shadow: var(--brillo); }\r
\r
.btn {\r
    display: inline-block; border: 1px solid var(--borde); background: linear-gradient(160deg, rgba(255, 255, 255, .14), rgba(255, 255, 255, .05)); color: var(--texto);\r
    border-radius: 99px; padding: 8px 18px; font: inherit; cursor: pointer; line-height: 1.2; box-shadow: var(--brillo);\r
    -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);\r
}\r
.btn:hover { border-color: var(--borde-fuerte); color: #fff; background: linear-gradient(160deg, rgba(255, 255, 255, .2), rgba(255, 255, 255, .08)); }\r
.btn-primario { background: linear-gradient(135deg, #7d96ff, #7a55f5); border-color: rgba(255, 255, 255, .35); color: #fff; font-weight: 600; box-shadow: 0 8px 24px rgba(106, 110, 255, .5), inset 0 1px 0 rgba(255, 255, 255, .4); }\r
.btn-primario:hover { color: #fff; background: linear-gradient(135deg, #8da4ff, #8864ff); }\r
.btn-verde { background: linear-gradient(135deg, #58e8b6, #1fbf8c); border-color: rgba(255, 255, 255, .35); color: #05261b; font-weight: 700; letter-spacing: .02em; box-shadow: 0 8px 22px rgba(40, 200, 150, .42), inset 0 1px 0 rgba(255, 255, 255, .45); }\r
.btn-verde:hover { color: #05261b; filter: brightness(1.07); background: linear-gradient(135deg, #58e8b6, #1fbf8c); }\r
.btn-ghost { background: transparent; box-shadow: none; }\r
.btn.disabled, .btn:disabled { opacity: .42; pointer-events: none; }\r
.btn-mini { padding: 3px 12px; font-size: 12px; }\r
\r
/* Campos: vidrio hundido */\r
.filtros select, .filtros input[type=text], .filtros input[type=date], .acciones select,\r
.estado-form select, .estado-form input, .estado-form textarea,\r
.form-usuario select, .form-usuario input[type=text], .form-usuario input[type=password],\r
.login-caja input[type=text], .login-caja input[type=password], .guia-cuenta select, .guia-cuenta input {\r
    background: var(--vidrio-hundido); border: 1px solid var(--borde); color: var(--texto);\r
    border-radius: 99px; padding: 8px 16px; font: inherit; color-scheme: dark;\r
    box-shadow: inset 0 2px 6px rgba(0, 0, 0, .3);\r
}\r
select option { background: #121832; color: #fff; }\r
.filtros input:focus, .filtros select:focus, .acciones select:focus, .estado-form select:focus, .estado-form input:focus, .estado-form textarea:focus,\r
.form-usuario select:focus, .form-usuario input:focus, .login-caja input:focus, .guia-cuenta select:focus, .guia-cuenta input:focus { outline: 0; border-color: rgba(125, 150, 255, .8); box-shadow: inset 0 2px 6px rgba(0, 0, 0, .3), 0 0 0 3px rgba(111, 139, 255, .25); }\r
.filtros select:disabled { opacity: .55; }\r
\r
.filtros { margin-bottom: 20px; display: grid; gap: 12px; }\r
.buscar { display: flex; align-items: center; gap: 8px; background: var(--vidrio-hundido); border: 1px solid var(--borde); border-radius: 99px; padding: 0 18px; color: var(--suave); box-shadow: inset 0 2px 6px rgba(0, 0, 0, .3); }\r
.buscar input { flex: 1; background: transparent; border: 0; outline: 0; color: var(--texto); padding: 11px 0; font: inherit; }\r
.buscar:focus-within { border-color: rgba(125, 150, 255, .8); box-shadow: inset 0 2px 6px rgba(0, 0, 0, .3), 0 0 0 3px rgba(111, 139, 255, .25); }\r
.filtros-fila { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }\r
.filtros input[type=text] { width: 150px; }\r
.fecha { display: inline-flex; align-items: center; gap: 6px; color: var(--suave); font-size: 12px; }\r
\r
/* ---------- Tarjetas y tabla de issues ---------- */\r
.tarjeta {\r
    background: linear-gradient(160deg, rgba(255, 255, 255, .10), rgba(255, 255, 255, .035));\r
    -webkit-backdrop-filter: var(--desenfoque); backdrop-filter: var(--desenfoque);\r
    border: 1px solid var(--borde); border-radius: 24px; box-shadow: var(--sombra), var(--brillo); overflow: hidden;\r
}\r
.tabla-wrap { overflow-x: auto; }\r
.tabla { width: 100%; border-collapse: collapse; }\r
.tabla th { text-align: left; font-weight: 600; font-size: 12px; color: var(--suave); padding: 13px 16px; border-bottom: 1px solid var(--borde); white-space: nowrap; }\r
.tabla td { padding: 15px 16px; border-bottom: 1px solid rgba(255, 255, 255, .08); vertical-align: middle; }\r
.tabla tr:last-child td { border-bottom: 0; }\r
.tabla tbody tr:hover { background: rgba(255, 255, 255, .05); }\r
.tabla tr.nueva { box-shadow: inset 4px 0 0 var(--ambar); }\r
.tabla tr.inactivo { opacity: .5; }\r
.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }\r
td.num { font-size: 15px; }\r
.col-trend { white-space: nowrap; }\r
.col-fecha { white-space: nowrap; font-size: 13px; }\r
.col-tags { min-width: 180px; }\r
.vacio { text-align: center; color: var(--suave); padding: 30px 10px !important; }\r
\r
.col-issue { display: flex; gap: 12px; align-items: flex-start; min-width: 280px; }\r
.issue-titulo { font-weight: 600; font-size: 15px; word-break: break-word; }\r
.issue-titulo a:hover { text-decoration: underline; }\r
.issue-titulo.rojo { color: var(--rojo); }\r
.issue-msg { color: rgba(226, 231, 255, .78); word-break: break-word; }\r
.issue-sub { color: var(--suave); margin-top: 3px; word-break: break-all; }\r
\r
.ico { flex: 0 0 24px; width: 24px; height: 24px; border-radius: 8px; display: grid; place-items: center; font-weight: 800; font-size: 13px; margin-top: 1px; }\r
.ico-crash { background: rgba(255, 107, 127, .18); color: var(--rojo); border: 1px solid rgba(255, 107, 127, .4); }\r
.ico-anr { background: rgba(160, 130, 255, .2); color: #c2adff; border: 1px solid rgba(160, 130, 255, .4); }\r
.ico-cap { background: rgba(255, 179, 71, .18); color: #ffc56e; border: 1px solid rgba(255, 179, 71, .4); }\r
.ico-otro { background: rgba(255, 255, 255, .08); color: var(--suave); border: 1px solid var(--borde); }\r
\r
.spark rect { fill: #8da4ff; }\r
.spark rect.cero { fill: rgba(255, 255, 255, .13); }\r
\r
/* ---------- Etiquetas ---------- */\r
.chip { display: inline-block; border-radius: 99px; padding: 1px 10px; font-size: 12px; line-height: 1.7; background: rgba(125, 150, 255, .18); color: #c7d1ff; white-space: nowrap; border: 1px solid rgba(125, 150, 255, .28); }\r
.badge-crash { background: rgba(255, 107, 127, .18); color: #ffa1ae; border-color: rgba(255, 107, 127, .35); }\r
.badge-capturado { background: rgba(255, 179, 71, .17); color: #ffcf8a; border-color: rgba(255, 179, 71, .35); }\r
.badge-teclado { background: rgba(125, 150, 255, .2); color: #c7d1ff; }\r
.badge-anr { background: rgba(160, 130, 255, .2); color: #d0c0ff; border-color: rgba(160, 130, 255, .35); }\r
.badge-salida { background: rgba(255, 255, 255, .10); color: #cdd3f0; border-color: var(--borde); }\r
.chip-ver { background: var(--vidrio-hundido); color: var(--suave); max-width: 190px; overflow: hidden; text-overflow: ellipsis; vertical-align: bottom; border-color: var(--borde); }\r
.chip-nuevo { background: linear-gradient(135deg, #ffd27a, #ffab3c); color: #3a2400; font-weight: 700; border-color: transparent; }\r
\r
/* ---------- Detalle de un error ---------- */\r
.volver { display: inline-block; margin-bottom: 14px; color: var(--suave); }\r
.resumen-error { padding: 18px; margin-bottom: 18px; }\r
.resumen-cab { display: flex; gap: 12px; align-items: flex-start; margin-bottom: 14px; }\r
.metricas { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 14px; }\r
.metricas > div { display: flex; flex-direction: column; gap: 2px; font-size: 13px; }\r
.metricas b { font-size: 15px; font-weight: 600; word-break: break-word; }\r
.versiones { margin-top: 14px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }\r
.subtitulo { font-size: 15px; margin: 6px 0 10px; font-weight: 600; }\r
\r
/* ---------- Reportes (eventos) ---------- */\r
.evento { background: linear-gradient(160deg, rgba(255, 255, 255, .09), rgba(255, 255, 255, .03)); border: 1px solid var(--borde); -webkit-backdrop-filter: blur(16px); backdrop-filter: blur(16px); border-radius: 18px; margin-bottom: 12px; box-shadow: var(--brillo); }\r
.evento > summary { cursor: pointer; padding: 12px 16px; list-style-position: inside; }\r
.evento > summary:hover { background: rgba(255, 255, 255, .05); border-radius: 18px; }\r
.evento.reporte-nuevo { box-shadow: var(--brillo), inset 4px 0 0 var(--ambar); background: linear-gradient(160deg, rgba(255, 179, 71, .13), rgba(255, 179, 71, .03)); }\r
.evento-cuerpo { display: grid; grid-template-columns: minmax(240px, 340px) 1fr; gap: 20px; padding: 6px 18px 18px; border-top: 1px solid var(--borde); }\r
.datos { margin: 12px 0 0; display: grid; grid-template-columns: auto 1fr; gap: 6px 12px; font-size: 13px; align-content: start; }\r
.datos dt { color: var(--suave); }\r
.datos dd { margin: 0; word-break: break-word; }\r
.evento-main { margin-top: 12px; min-width: 0; }\r
.etiqueta-bloque { margin: 14px 0 6px; font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: var(--suave); }\r
pre.stack, pre.crumbs { margin: 0; padding: 14px; border-radius: 16px; font-size: 12px; overflow: auto; white-space: pre-wrap; word-break: break-all; }\r
pre.stack { background: rgba(3, 6, 18, .62); border: 1px solid var(--borde); color: #dfe5ff; max-height: 340px; }\r
pre.crumbs { background: var(--vidrio-hundido); border: 1px solid var(--borde); color: rgba(226, 231, 255, .85); max-height: 200px; }\r
.sugerencias { margin-top: 12px; padding: 14px 16px; border-radius: 18px; background: rgba(111, 139, 255, .12); border: 1px solid rgba(111, 139, 255, .35); }\r
.sugerencias ul { margin: 6px 0 0; padding-left: 18px; }\r
.sugerencias li { margin-bottom: 4px; }\r
\r
/* ---------- Paginación ---------- */\r
.pager { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; margin-top: 16px; }\r
.pager-nav { display: flex; align-items: center; gap: 10px; }\r
.pager-pos b { background: linear-gradient(135deg, #7d96ff, #7a55f5); color: #fff; border-radius: 99px; padding: 3px 12px; margin-right: 4px; }\r
\r
/* ---------- Pantallas angostas ---------- */\r
@media (max-width: 860px) {\r
    .app { flex-direction: column; padding: 10px; }\r
    .side { position: static; width: auto; height: auto; flex: none; flex-direction: row; align-items: center; flex-wrap: wrap; padding: 10px 14px; border-radius: 22px; }\r
    .brand { padding: 0 12px 0 0; }\r
    .menu-titulo, .side-resumen { display: none; }\r
    .menu { flex-direction: row; flex: 1; overflow-x: auto; }\r
    .menu svg { display: none; }\r
    .menu .deshabilitado { display: none; }\r
    .side-pie { margin: 0; padding: 0; }\r
    .usuario-datos { display: none; }\r
    .contenido { padding: 6px 4px 32px; }\r
    .topbar { padding: 10px 0 14px; }\r
    .evento-cuerpo { grid-template-columns: 1fr; }\r
    .filtros input[type=text] { width: 120px; }\r
}\r
\r
/* ---------- Inicio de sesión ---------- */\r
.salir { margin-left: auto; font-size: 12px; color: #fff; background: rgba(255, 255, 255, .12); border: 1px solid var(--borde); border-radius: 99px; padding: 3px 12px; }\r
.salir:hover { color: #fff; background: rgba(255, 255, 255, .22); }\r
.login-body { display: grid; place-items: center; min-height: 100vh; padding: 16px; }\r
.login-caja { width: 100%; max-width: 390px; padding: 34px 30px; display: grid; gap: 14px; border-radius: 32px; box-shadow: 0 30px 80px rgba(0, 0, 0, .5), var(--brillo); }\r
.login-caja .brand { padding: 0 0 4px; font-size: 22px; }\r
.login-caja p { margin: 0; }\r
.login-caja label { display: grid; gap: 5px; font-size: 12px; color: var(--suave); }\r
.login-caja input[type=text], .login-caja input[type=password] { padding: 12px 18px; font-size: 14px; }\r
.login-caja .btn { padding: 12px; font-size: 15px; }\r
.login-error { background: rgba(255, 107, 127, .14); border: 1px solid rgba(255, 107, 127, .45); color: #ffb0ba; border-radius: var(--radio); padding: 8px 12px; font-size: 13px; }\r
\r
/* ---------- Ficha del error ---------- */\r
.pad { padding: 20px; }\r
.ficha-cab { padding: 20px; margin-bottom: 18px; }\r
.resumen-texto { min-width: 0; }\r
.chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }\r
.chip-cuenta { background: rgba(125, 150, 255, .18); color: #c7d1ff; }\r
.chip-sub { background: rgba(255, 200, 87, .16); color: #ffdc8c; border-color: rgba(255, 200, 87, .35); }\r
.chip-reaparece { background: rgba(255, 107, 139, .18); color: #ffa3b8; border-color: rgba(255, 107, 139, .4); }\r
.estado-nuevo { background: rgba(125, 150, 255, .2); color: #c7d1ff; }\r
.estado-en_revision { background: rgba(255, 179, 71, .18); color: #ffcf8a; border-color: rgba(255, 179, 71, .38); }\r
.estado-resuelto { background: rgba(55, 214, 160, .17); color: #7ff0c8; border-color: rgba(55, 214, 160, .4); }\r
.estado-ignorado { background: rgba(255, 255, 255, .09); color: #cdd3f0; border-color: var(--borde); }\r
.chip-rol-admin { background: rgba(255, 138, 76, .18); color: #ffc19a; border-color: rgba(255, 138, 76, .4); }\r
.chip-rol-editor { background: rgba(125, 150, 255, .2); color: #c7d1ff; }\r
.chip-rol-lector { background: rgba(255, 255, 255, .09); color: #cdd3f0; border-color: var(--borde); }\r
\r
.estado-form { margin-top: 18px; padding-top: 18px; border-top: 1px solid var(--borde); display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; align-items: end; }\r
.estado-form label, .form-usuario label, .guia-cuenta label { display: grid; gap: 5px; font-size: 12px; color: var(--suave); }\r
.estado-form textarea { resize: vertical; min-height: 54px; border-radius: 18px; }\r
.estado-nota { grid-column: 1 / -1; }\r
.estado-acciones { grid-column: 1 / -1; display: flex; align-items: center; gap: 14px; }\r
\r
.aviso { padding: 10px 16px; border-radius: 16px; margin-bottom: 16px; font-size: 13px; border: 1px solid var(--borde); }\r
.aviso-ok { background: rgba(55, 214, 160, .13); border-color: rgba(55, 214, 160, .42); color: #8ff3d0; }\r
.aviso-error { background: rgba(255, 107, 127, .13); border-color: rgba(255, 107, 127, .45); color: #ffb0ba; }\r
\r
.ficha-dos { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 18px; margin-bottom: 18px; align-items: start; }\r
.bloque-titulo { margin: 0 0 12px; font-size: 15px; font-weight: 600; }\r
.bloque-suelto { margin: 18px 0 10px; }\r
.bloque-cab { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; }\r
.bloque-cab .bloque-titulo { margin: 0; }\r
details > summary.bloque-titulo { cursor: pointer; margin: 0; }\r
section.tarjeta { margin-bottom: 18px; }\r
.seccion-ia { border-color: rgba(255, 138, 76, .45); box-shadow: var(--sombra), var(--brillo), 0 0 0 1px rgba(255, 138, 76, .12); }\r
.ia-texto { max-height: 360px !important; }\r
\r
.grafico { width: 100%; height: 230px; display: block; }\r
.grafico-eje { display: flex; justify-content: space-between; font-size: 11px; color: var(--suave); margin-top: 4px; }\r
.grafico .rejilla { stroke: rgba(255, 255, 255, .13); stroke-width: 1; }\r
.grafico .barra { fill: #8da4ff; }\r
.grafico .barra:hover { fill: #b3c2ff; }\r
.grafico .barra.cero { fill: rgba(255, 255, 255, .10); }\r
.grafico .eje { fill: var(--suave); font-size: 10px; }\r
.grafico-max { text-align: right; margin-top: 2px; }\r
\r
.top-grupo { margin-bottom: 12px; }\r
.top-titulo { margin-bottom: 4px; }\r
.top-fila { display: grid; grid-template-columns: minmax(80px, 38%) 1fr 38px; gap: 8px; align-items: center; font-size: 12px; padding: 2px 0; }\r
.top-etq { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\r
.top-barra { background: var(--vidrio-hundido); border: 1px solid var(--borde); border-radius: 99px; height: 9px; overflow: hidden; }\r
.top-barra i { display: block; height: 100%; background: linear-gradient(90deg, #ffb066, var(--naranja)); border-radius: 99px; }\r
.top-pct { text-align: right; color: var(--suave); }\r
\r
.ficha-nav { padding: 14px 16px; margin-bottom: 18px; display: grid; gap: 10px; }\r
.ficha-nav-botones { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }\r
.ficha-nav-pos { flex: 1; text-align: center; color: var(--suave); font-size: 13px; min-width: 200px; }\r
.ficha-nav-pos b { color: #fff; }\r
.ficha-saltos { font-size: 12px; color: var(--suave); display: flex; flex-wrap: wrap; gap: 4px 14px; }\r
.ficha-saltos a { color: #b3c2ff; }\r
.ficha-saltos a:hover { text-decoration: underline; color: #fff; }\r
\r
.resumen-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px 20px; }\r
.resumen-grid > div { display: flex; flex-direction: column; gap: 2px; font-size: 13px; min-width: 0; }\r
.resumen-grid b { font-weight: 600; word-break: break-word; }\r
\r
.stack .linea { color: rgba(214, 221, 255, .5); }\r
.stack .linea.en-app { color: #fff; background: rgba(125, 150, 255, .28); display: inline-block; width: 100%; box-shadow: inset 3px 0 0 var(--naranja); padding-left: 6px; margin-left: -6px; }\r
.stack.solo-app .linea:not(.en-app) { display: none; }\r
\r
.pasos { list-style: none; margin: 0; padding: 0 0 0 6px; border-left: 2px solid var(--borde); margin-left: 6px; }\r
.paso { position: relative; padding: 5px 0 5px 18px; display: grid; grid-template-columns: 70px 1fr; gap: 8px; font-size: 13px; }\r
.paso::before { content: ""; position: absolute; left: -9px; top: 12px; width: 8px; height: 8px; border-radius: 50%; background: rgba(255, 255, 255, .35); border: 2px solid #0d1224; }\r
.paso.abre::before { background: var(--acento); }\r
.paso.cierra::before { background: rgba(255, 255, 255, .5); }\r
.paso.error::before { background: var(--rojo); box-shadow: 0 0 0 3px rgba(255, 107, 127, .3); }\r
.paso-hora { color: var(--suave); }\r
.paso.error .paso-texto { color: #ffb0ba; }\r
\r
.tarjetas-ctx { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; }\r
.tarjetas-ctx .tarjeta { margin-bottom: 0; }\r
.ctx-titulo { font-weight: 600; font-size: 13px; margin-bottom: 8px; color: #dfe5ff; }\r
.ctx .datos { margin: 0; grid-template-columns: minmax(90px, 42%) 1fr; }\r
\r
.tabla-chica th, .tabla-chica td { padding: 10px 14px; font-size: 13px; }\r
.fila-activa { background: rgba(125, 150, 255, .14); }\r
\r
@media (max-width: 860px) {\r
    .ficha-dos { grid-template-columns: 1fr; }\r
    .paso { grid-template-columns: 58px 1fr; }\r
}\r
.versiones-ficha { margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--borde); display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }\r
\r
/* ---------- Globo de datos de los graficos (panel.js) ---------- */\r
.globo { position: fixed; z-index: 1000; pointer-events: none; padding: 7px 12px; border-radius: 12px; font-size: 12px; color: #fff; max-width: 260px;\r
    background: rgba(14, 20, 44, .82); border: 1px solid var(--borde-fuerte); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); box-shadow: 0 10px 30px rgba(0, 0, 0, .5); }\r
.globo[hidden] { display: none; }\r
.clic { cursor: pointer; transition: transform .15s ease, filter .15s ease; }\r
.clic:hover { transform: translateY(-1px); filter: brightness(1.12); }\r
\r
/* ---------- Graficos (clases g-*) ---------- */\r
.g-linea { stroke: rgba(255, 255, 255, .12); stroke-width: 1; }\r
.g-punteada { stroke-dasharray: 3 4; }\r
.g-txt { fill: var(--suave); }\r
.g-b1 { fill: #8da4ff; }\r
.g-b2 { fill: var(--amarillo); }\r
.g-hit { fill: transparent; }\r
.g-col { cursor: pointer; }\r
.g-col:hover .g-hit { fill: rgba(255, 255, 255, .08); }\r
.g-col:hover .g-b1 { fill: #b6c5ff; }\r
.g-col:hover .g-b2 { fill: #ffdc8c; }\r
.oculta-b1 .g-b1 { display: none; }\r
.oculta-b2 .g-b2 { display: none; }\r
.g-curva { stroke: var(--naranja); filter: drop-shadow(0 4px 8px rgba(255, 138, 76, .45)); }\r
.g-area-a { stop-color: #ff8a4c; stop-opacity: .5; }\r
.g-area-b { stop-color: #ff8a4c; stop-opacity: 0; }\r
.g-guia { stroke: rgba(255, 255, 255, .4); stroke-dasharray: 3 3; opacity: 0; }\r
.g-punto { fill: #fff; stroke: var(--naranja); stroke-width: 2; opacity: 0; }\r
.g-col:hover .g-guia, .g-col:hover .g-punto { opacity: 1; }\r
.g-pista { stroke: rgba(255, 255, 255, .11); }\r
.g-arco { filter: drop-shadow(0 0 5px rgba(140, 160, 255, .45)); }\r
.g-eje-pie { margin-top: 6px; }\r
\r
/* ---------- Resumen (dashboard) ---------- */\r
.rejilla-res { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 22px; align-items: stretch; }\r
.rejilla-res > section { min-width: 0; margin-bottom: 0; }\r
.rejilla-res .tarjeta { padding: 18px 20px; }\r
.filtros-resumen select { min-width: 150px; }\r
.tj-cab { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 12px; flex-wrap: wrap; }\r
.tj-cab h3 { font-size: 14px; font-weight: 700; }\r
.tj-cab .grande { font-size: 22px; color: #fff; }\r
.leyenda { font-size: 11px; color: var(--suave); display: inline-flex; align-items: center; gap: 8px; }\r
.leyenda-btn { background: transparent; border: 0; color: var(--suave); font: inherit; font-size: 11px; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; padding: 2px 6px; border-radius: 99px; }\r
.leyenda-btn:hover { background: rgba(255, 255, 255, .09); color: #fff; }\r
.leyenda-btn.apagada { opacity: .4; text-decoration: line-through; }\r
.leyenda i, .leyenda-btn i { display: inline-block; width: 9px; height: 9px; border-radius: 50%; }\r
.pt-a { background: #8da4ff; }\r
.pt-b { background: var(--amarillo); }\r
.g-eje { display: flex; justify-content: space-between; font-size: 10px; color: var(--suave); margin-top: 4px; }\r
.c-area svg { height: 140px; }\r
.c-barras svg { height: auto; }\r
\r
.anillo-g { position: relative; margin: 0 auto; display: block; color: inherit; }\r
.anillo-g-txt { position: absolute; inset: 0; display: grid; place-items: center; font-weight: 700; font-size: 17px; color: #fff; z-index: 1; }\r
.anillo-g::after { content: ""; position: absolute; inset: 21%; border-radius: 50%; background: rgba(4, 7, 20, .35); box-shadow: inset 0 2px 8px rgba(0, 0, 0, .4); z-index: 0; }\r
.anillo-par { display: flex; justify-content: space-around; gap: 12px; text-align: center; align-items: center; height: 100%; min-height: 150px; }\r
.anillo-par > div { display: flex; flex-direction: column; align-items: center; }\r
.anillo-par p { margin: 12px 0 0; font-size: 11px; color: rgba(226, 231, 255, .8); line-height: 1.35; }\r
.c-anillos { display: grid; align-items: center; }\r
\r
.c-ultimos { display: flex; flex-direction: column; gap: 16px; justify-content: center; }\r
.mini-fila { display: flex; align-items: center; gap: 12px; padding: 13px 16px; border-radius: 20px; color: inherit;\r
    background: linear-gradient(160deg, rgba(255, 255, 255, .11), rgba(255, 255, 255, .04)); border: 1px solid var(--borde);\r
    -webkit-backdrop-filter: var(--desenfoque); backdrop-filter: var(--desenfoque); box-shadow: var(--sombra), var(--brillo); }\r
.mini-fila > div { flex: 1; min-width: 0; display: flex; flex-direction: column; }\r
.mini-fila b { font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\r
.mini-fila small { color: var(--suave); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\r
.punto { display: inline-block; width: 9px; height: 9px; border-radius: 50%; flex: 0 0 9px; }\r
.punto.verde { background: var(--verde); box-shadow: 0 0 8px var(--verde); }\r
.punto.amarillo { background: var(--amarillo); box-shadow: 0 0 8px var(--amarillo); }\r
.redondo { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; flex: 0 0 36px; }\r
.redondo.verde { background: linear-gradient(135deg, #58e8b6, #1fbf8c); box-shadow: 0 6px 16px rgba(40, 200, 150, .5), inset 0 1px 0 rgba(255, 255, 255, .5); }\r
.redondo.amarillo { background: linear-gradient(135deg, #ffe08a, #ffb830); box-shadow: 0 6px 16px rgba(255, 184, 48, .5), inset 0 1px 0 rgba(255, 255, 255, .5); }\r
\r
.c-progreso { display: grid; gap: 20px; align-content: center; }\r
.progreso { display: block; color: inherit; }\r
.progreso-cab { display: flex; justify-content: space-between; align-items: baseline; font-size: 12px; font-weight: 700; letter-spacing: .03em; margin-bottom: 2px; }\r
.progreso-cab b { font-size: 16px; }\r
.barra { height: 11px; border-radius: 99px; background: var(--vidrio-hundido); border: 1px solid var(--borde); margin-top: 8px; overflow: hidden; }\r
.barra i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #ffb066, var(--naranja)); box-shadow: 0 0 12px rgba(255, 138, 76, .6); }\r
\r
.fila-tipo { display: flex; align-items: center; gap: 10px; padding: 9px 6px; border-bottom: 1px dashed rgba(255, 255, 255, .13); font-size: 13px; color: inherit; border-radius: 8px; }\r
.fila-tipo:last-child { border-bottom: 0; }\r
.fila-tipo:hover { background: rgba(255, 255, 255, .06); transform: none; }\r
.fila-tipo > span:nth-child(2) { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\r
.ico-gris { color: var(--naranja); }\r
\r
.minis { display: flex; gap: 10px; text-align: center; overflow-x: auto; scroll-snap-type: x mandatory; scroll-behavior: smooth; padding-bottom: 6px; scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, .25) transparent; }\r
.minis::-webkit-scrollbar { height: 6px; }\r
.minis::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, .25); border-radius: 99px; }\r
.mini-cuenta { flex: 0 0 calc((100% - 20px) / 3); min-width: 0; scroll-snap-align: start; display: flex; flex-direction: column; align-items: center; }\r
.minis small { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; margin-top: 8px; font-size: 11px; color: rgba(226, 231, 255, .8); line-height: 1.3; min-height: 2.6em; max-width: 100%; word-break: break-word; }\r
.c-minis { display: flex; flex-direction: column; }\r
.c-minis .minis { margin: auto 0; }\r
.carrusel-ctl { display: inline-flex; gap: 6px; }\r
.carrusel-btn { width: 28px; height: 28px; border-radius: 50%; border: 1px solid var(--borde); background: rgba(255, 255, 255, .08); color: #fff; font-size: 18px; line-height: 1; cursor: pointer; display: grid; place-items: center; padding: 0 0 2px; }\r
.carrusel-btn:hover { background: rgba(255, 255, 255, .18); }\r
.carrusel-pista { text-align: center; margin-top: 4px; font-size: 11px; }\r
.minis .anillo-g-txt { font-size: 13px; }\r
\r
.c-pastillas { display: flex; justify-content: center; align-items: center; padding: 8px 0; }\r
.pastillas-zona { display: flex; align-items: center; gap: 18px; min-width: 0; max-width: 100%; }\r
.pastillas-col { display: flex; flex-direction: column; align-items: center; gap: 8px; flex: 0 0 auto; }\r
.pastillas-visor { width: 178px; overflow-x: auto; scroll-snap-type: x mandatory; scroll-behavior: smooth; padding: 0 2px 6px; scrollbar-width: none; }\r
.pastillas-visor::-webkit-scrollbar { display: none; }\r
.pastillas { display: flex; gap: 16px; align-items: flex-end; width: max-content; }\r
.pastilla { scroll-snap-align: start; }\r
.pastilla { display: flex; flex-direction: column; align-items: center; gap: 8px; font-size: 13px; color: inherit; }\r
.pastilla-caja { width: 46px; height: 150px; border-radius: 99px; background: var(--vidrio-hundido); border: 1px solid var(--borde); box-shadow: inset 0 2px 8px rgba(0, 0, 0, .35); display: flex; align-items: flex-end; overflow: hidden; }\r
.pastilla-caja i { display: block; width: 100%; border-radius: 99px; box-shadow: 0 -2px 10px rgba(255, 255, 255, .2); }\r
.leyenda-lista { list-style: none; margin: 0; padding: 0 6px 0 0; max-height: 190px; overflow-y: auto; min-width: 0; scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, .25) transparent; font-size: 12px; color: rgba(226, 231, 255, .8); display: grid; gap: 14px; align-content: start; }\r
.leyenda-lista li { display: flex; align-items: center; gap: 8px; }\r
.leyenda-lista i { display: inline-block; width: 22px; height: 4px; border-radius: 4px; flex: 0 0 22px; }\r
.leyenda-lista li span { min-width: 0; }\r
\r
.c-stats { display: grid; grid-template-columns: 1fr 1fr; padding: 0 !important; grid-column: span 2; }\r
.stat { padding: 18px 20px; display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }\r
.stat + .stat { border-left: 1px solid var(--borde); }\r
.stat small { font-size: 11px; font-weight: 600; letter-spacing: .05em; color: var(--suave); }\r
.stat-num { font-size: 28px; font-weight: 700; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; color: #fff; }\r
.stat-num em { font-style: normal; font-size: 11px; font-weight: 500; color: var(--suave); }\r
.flecha { width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; font-size: 12px; background: rgba(255, 255, 255, .14); color: var(--suave); }\r
.flecha.sube { background: linear-gradient(135deg, #ff9b5c, #ff5a3c); color: #fff; }\r
.flecha.baja { background: linear-gradient(135deg, #58e8b6, #1fbf8c); color: #05261b; }\r
\r
/* ---------- Usuarios ---------- */\r
.dos-col { display: grid; grid-template-columns: minmax(300px, 380px) minmax(0, 1fr); gap: 22px; align-items: start; }\r
.form-usuario { display: grid; gap: 14px; align-content: start; }\r
.form-usuario .check, .checks .check { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--texto); }\r
.form-usuario input[type=checkbox] { width: 16px; height: 16px; accent-color: var(--naranja); box-shadow: none; }\r
.checks { border: 0; margin: 0; padding: 0; display: grid; gap: 8px; }\r
.checks legend { font-size: 12px; color: var(--suave); padding: 0; margin-bottom: 6px; }\r
.form-fila { grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); align-items: end; }\r
\r
/* ---------- Guia de integracion ---------- */\r
.guia-intro { margin-bottom: 20px; }\r
.guia-intro p { margin: 0 0 12px; }\r
.guia-cuenta { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; margin: 14px 0; }\r
.pasos-guia { list-style: none; margin: 0 0 20px; padding: 0; display: grid; gap: 18px; }\r
.paso-g { display: flex; gap: 18px; margin: 0 !important; }\r
.paso-num { flex: 0 0 44px; width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; font-size: 20px; font-weight: 800; color: #fff;\r
    background: radial-gradient(circle at 30% 25%, #ffc08a, #ff7a3c 75%); box-shadow: 0 8px 22px rgba(255, 122, 60, .5), inset 0 1px 0 rgba(255, 255, 255, .5); }\r
.paso-cuerpo { min-width: 0; flex: 1; }\r
.paso-cuerpo h2 { font-size: 18px; margin: 4px 0 8px; }\r
.paso-cuerpo p { margin: 0 0 12px; }\r
.paso-cuerpo ol { margin: 0 0 12px; padding-left: 20px; }\r
.paso-cuerpo li { margin-bottom: 8px; }\r
.bloque-codigo { position: relative; margin: 8px 0 14px; }\r
.bloque-codigo pre { margin: 0; padding: 16px 70px 16px 16px; border-radius: 16px; background: rgba(3, 6, 18, .62); border: 1px solid var(--borde); color: #dfe5ff;\r
    font: 12.5px/1.5 ui-monospace, "Cascadia Mono", Consolas, monospace; white-space: pre-wrap; word-break: break-word; overflow: auto; }\r
.bloque-codigo .btn { position: absolute; top: 10px; right: 10px; }\r
.bloque-codigo .v-cuenta, .bloque-codigo .v-usuario { color: #ffcf8a; font-weight: 700; }\r
details.problema { border: 1px solid var(--borde); border-radius: 16px; background: var(--vidrio); padding: 10px 16px; margin-bottom: 10px; }\r
details.problema summary { cursor: pointer; font-weight: 600; }\r
details.problema[open] { background: var(--vidrio-2); }\r
details.problema ul { margin: 10px 0 2px; padding-left: 20px; }\r
details.problema p { margin: 10px 0 2px; }\r
\r
@media (max-width: 1180px) {\r
    .rejilla-res { grid-template-columns: repeat(2, minmax(0, 1fr)); }\r
    .dos-col { grid-template-columns: 1fr; }\r
}\r
@media (max-width: 720px) {\r
    .rejilla-res { grid-template-columns: 1fr; }\r
    .paso-g { flex-direction: column; gap: 10px; }\r
}\r
`,__vite_glob_0_15=`<?php\r
/**\r
 * RigelTrace - Usuarios del panel (solo administradores).\r
 *\r
 * Crear usuarios, cambiar su rol, activarlos o desactivarlos, asignarles cuentas y restablecer su clave.\r
 * Se guardan en la tabla panel_usuarios (y las cuentas en panel_permisos). Requiere sql/50_usuarios_panel.sql.\r
 *\r
 * Roles: admin = todo | editor = ve sus cuentas y cambia estados | lector = solo ve sus cuentas.\r
 * Los usuarios de config.local.php siguen entrando como administradores aunque no esten aqui.\r
 */\r
\r
require_once 'auth.php';\r
rt_requerir_admin();\r
\r
require_once 'DataSource.php';\r
require_once 'layout.php';\r
$db = new \\Phppot\\DataSource();\r
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT); // los errores de MySQL se atrapan abajo\r
\r
if (empty($_SESSION['rt_csrf_panel'])) {\r
    $_SESSION['rt_csrf_panel'] = bin2hex(random_bytes(16));\r
}\r
\r
const US_ROLES = array('admin' => 'Administrador', 'editor' => 'Editor', 'lector' => 'Lector');\r
\r
function us_ir($ok, $mensaje, $extra = array())\r
{\r
    header('Location: usuarios.php?' . http_build_query(array_merge(array(($ok ? 'ok' : 'err') => $mensaje), $extra)));\r
    exit;\r
}\r
\r
$tabla_ok = !empty($db->select("SHOW TABLES LIKE 'panel_usuarios'"));\r
$cuentas = array();\r
foreach ((array)$db->select('SELECT cuenta, nombre FROM cuentas WHERE activa = 1 ORDER BY nombre') as $c) {\r
    $cuentas[$c['cuenta']] = $c['nombre'];\r
}\r
$mi_uid = isset($_SESSION['uid']) ? (int)$_SESSION['uid'] : 0;\r
\r
// ---- Guardar (crear o editar)\r
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $tabla_ok) {\r
    $token = isset($_POST['csrf']) ? (string)$_POST['csrf'] : '';\r
    if (!hash_equals($_SESSION['rt_csrf_panel'], $token)) {\r
        us_ir(false, 'La página expiró. Intenta de nuevo.');\r
    }\r
    $accion = isset($_POST['accion']) ? $_POST['accion'] : '';\r
    $nombre = isset($_POST['nombre']) ? trim((string)$_POST['nombre']) : '';\r
    $nombre = function_exists('mb_substr') ? mb_substr($nombre, 0, 100, 'UTF-8') : substr($nombre, 0, 100);\r
    $rol = isset($_POST['rol']) && isset(US_ROLES[$_POST['rol']]) ? $_POST['rol'] : 'lector';\r
    $clave = isset($_POST['clave']) ? (string)$_POST['clave'] : '';\r
    $asignadas = array();\r
    if (isset($_POST['cuentas']) && is_array($_POST['cuentas'])) {\r
        foreach ($_POST['cuentas'] as $c) {\r
            if (isset($cuentas[$c])) { $asignadas[] = $c; }\r
        }\r
    }\r
\r
    try {\r
        if ($accion === 'crear') {\r
            $usuario = isset($_POST['usuario']) ? rt_normalizar_usuario($_POST['usuario']) : '';\r
            if (rt_validar_usuario($usuario) !== '') {\r
                us_ir(false, rt_validar_usuario($usuario));\r
            }\r
            if (rt_validar_clave($clave) !== '') {\r
                us_ir(false, rt_validar_clave($clave));\r
            }\r
            $existe = $db->select('SELECT id FROM panel_usuarios WHERE usuario = ? LIMIT 1', 's', array($usuario));\r
            if (!empty($existe) || isset(rt_usuarios()[$usuario])) {\r
                us_ir(false, 'Ya existe un usuario con ese nombre.');\r
            }\r
            $id = $db->insert(\r
                'INSERT INTO panel_usuarios (usuario, nombre, clave_hash, rol, activo) VALUES (?,?,?,?,1)',\r
                'ssss',\r
                array($usuario, $nombre, password_hash($clave, PASSWORD_DEFAULT), $rol)\r
            );\r
            foreach ($asignadas as $c) {\r
                $db->execute('INSERT IGNORE INTO panel_permisos (usuario_id, cuenta) VALUES (?, ?)', 'is', array((int)$id, $c));\r
            }\r
            us_ir(true, 'Usuario ' . $usuario . ' creado.');\r
        }\r
\r
        if ($accion === 'editar') {\r
            $id = isset($_POST['id']) ? (int)$_POST['id'] : 0;\r
            $actual = $db->select('SELECT id, usuario FROM panel_usuarios WHERE id = ? LIMIT 1', 'i', array($id));\r
            if (empty($actual)) {\r
                us_ir(false, 'No se encontró el usuario.');\r
            }\r
            $activo = isset($_POST['activo']) ? 1 : 0;\r
            if ($id === $mi_uid) {\r
                // no te quitas el acceso a ti mismo por accidente\r
                $rol = 'admin';\r
                $activo = 1;\r
            }\r
            $usuario_nuevo = isset($_POST['usuario']) ? rt_normalizar_usuario($_POST['usuario']) : $actual[0]['usuario'];\r
            if (rt_validar_usuario($usuario_nuevo) !== '') {\r
                us_ir(false, rt_validar_usuario($usuario_nuevo), array('editar' => $id));\r
            }\r
            if ($clave !== '' && rt_validar_clave($clave) !== '') {\r
                us_ir(false, rt_validar_clave($clave), array('editar' => $id));\r
            }\r
            if ($usuario_nuevo !== $actual[0]['usuario']) {\r
                $repetido = $db->select('SELECT id FROM panel_usuarios WHERE usuario = ? AND id <> ? LIMIT 1', 'si', array($usuario_nuevo, $id));\r
                if (!empty($repetido) || isset(rt_usuarios()[$usuario_nuevo])) {\r
                    us_ir(false, 'Ya existe un usuario con ese nombre.', array('editar' => $id));\r
                }\r
            }\r
            $db->execute('UPDATE panel_usuarios SET usuario = ?, nombre = ?, rol = ?, activo = ? WHERE id = ?', 'sssii', array($usuario_nuevo, $nombre, $rol, $activo, $id));\r
            if ($id === $mi_uid) { $_SESSION['username'] = $usuario_nuevo; }\r
            if ($clave !== '') {\r
                $db->execute('UPDATE panel_usuarios SET clave_hash = ? WHERE id = ?', 'si', array(password_hash($clave, PASSWORD_DEFAULT), $id));\r
            }\r
            $db->execute('DELETE FROM panel_permisos WHERE usuario_id = ?', 'i', array($id));\r
            foreach ($asignadas as $c) {\r
                $db->execute('INSERT IGNORE INTO panel_permisos (usuario_id, cuenta) VALUES (?, ?)', 'is', array($id, $c));\r
            }\r
            us_ir(true, 'Cambios guardados para ' . $actual[0]['usuario'] . '.');\r
        }\r
    } catch (\\mysqli_sql_exception $e) {\r
        error_log('RigelTrace usuarios: ' . $e->getMessage());\r
        us_ir(false, 'No se pudo guardar. Si es la primera vez, ejecuta sql/50_usuarios_panel.sql en la base rigeltrace.');\r
    }\r
    us_ir(false, 'Acción no válida.');\r
}\r
\r
// ---- Datos para mostrar\r
$usuarios = array();\r
$permisos = array();\r
if ($tabla_ok) {\r
    $usuarios = (array)$db->select('SELECT id, usuario, nombre, rol, activo, creado, ultimo_ingreso FROM panel_usuarios ORDER BY usuario');\r
    foreach ((array)$db->select('SELECT usuario_id, cuenta FROM panel_permisos') as $p) {\r
        $permisos[(int)$p['usuario_id']][] = $p['cuenta'];\r
    }\r
}\r
$editar_id = isset($_GET['editar']) ? (int)$_GET['editar'] : 0;\r
$en_edicion = null;\r
foreach ($usuarios as $u) {\r
    if ((int)$u['id'] === $editar_id) { $en_edicion = $u; }\r
}\r
$sel_edicion = $en_edicion ? (isset($permisos[(int)$en_edicion['id']]) ? $permisos[(int)$en_edicion['id']] : array()) : array();\r
\r
rt_cabecera($db, 'Usuarios', 'usuarios');\r
?>\r
<header class="encabezado">\r
    <div class="titulo-fila"><h1>Usuarios</h1><span class="pildora"><?php echo count($usuarios); ?> en la base</span></div>\r
</header>\r
\r
<?php if (isset($_GET['ok'])) { ?><div class="aviso aviso-ok"><?php echo rt_h($_GET['ok']); ?></div><?php } ?>\r
<?php if (isset($_GET['err'])) { ?><div class="aviso aviso-error"><?php echo rt_h($_GET['err']); ?></div><?php } ?>\r
<?php if (!$tabla_ok) { ?>\r
    <div class="aviso aviso-error">Falta crear la tabla de usuarios: ejecuta <b>sql/50_usuarios_panel.sql</b> en la base rigeltrace.</div>\r
<?php } ?>\r
\r
<div class="dos-col">\r
    <section class="tarjeta pad">\r
        <h3 class="bloque-titulo"><?php echo $en_edicion ? 'Editar a ' . rt_h($en_edicion['usuario']) : 'Nuevo usuario'; ?></h3>\r
        <form method="post" action="usuarios.php" class="form-usuario" autocomplete="off">\r
            <input type="hidden" name="csrf" value="<?php echo rt_h($_SESSION['rt_csrf_panel']); ?>">\r
            <input type="hidden" name="accion" value="<?php echo $en_edicion ? 'editar' : 'crear'; ?>">\r
            <?php if ($en_edicion) { ?><input type="hidden" name="id" value="<?php echo (int)$en_edicion['id']; ?>"><?php } ?>\r
\r
            <label>Usuario<input type="text" name="usuario" required minlength="3" maxlength="60" value="<?php echo $en_edicion ? rt_h($en_edicion['usuario']) : ''; ?>" placeholder="ej. Ana Pérez"></label>\r
            <label>Nombre<input type="text" name="nombre" maxlength="100" value="<?php echo $en_edicion ? rt_h($en_edicion['nombre']) : ''; ?>" placeholder="Nombre para mostrar"></label>\r
            <label><?php echo $en_edicion ? 'Contraseña nueva (opcional)' : 'Contraseña'; ?>\r
                <input type="password" name="clave" minlength="<?php echo RT_CLAVE_MIN; ?>" <?php echo $en_edicion ? '' : 'required'; ?> autocomplete="new-password" placeholder="Mínimo <?php echo RT_CLAVE_MIN; ?> caracteres"></label>\r
            <label>Rol\r
                <select name="rol" <?php echo ($en_edicion && (int)$en_edicion['id'] === $mi_uid) ? 'disabled' : ''; ?>>\r
                    <?php foreach (US_ROLES as $k => $v) { ?>\r
                        <option value="<?php echo $k; ?>" <?php echo ($en_edicion ? $en_edicion['rol'] : 'lector') === $k ? 'selected' : ''; ?>><?php echo rt_h($v); ?></option>\r
                    <?php } ?>\r
                </select>\r
            </label>\r
            <?php if ($en_edicion) { ?>\r
                <label class="check"><input type="checkbox" name="activo" <?php echo (int)$en_edicion['activo'] === 1 ? 'checked' : ''; ?> <?php echo (int)$en_edicion['id'] === $mi_uid ? 'disabled' : ''; ?>> Usuario activo (si lo desmarcas, no puede entrar)</label>\r
            <?php } ?>\r
\r
            <fieldset class="checks">\r
                <legend>Cuentas que puede ver <small class="muted">(el administrador ve todas)</small></legend>\r
                <?php foreach ($cuentas as $k => $nombre_c) { ?>\r
                    <label class="check"><input type="checkbox" name="cuentas[]" value="<?php echo rt_h($k); ?>" <?php echo in_array($k, $sel_edicion, true) ? 'checked' : ''; ?>> <?php echo rt_h($nombre_c); ?></label>\r
                <?php } ?>\r
            </fieldset>\r
\r
            <div class="estado-acciones">\r
                <button type="submit" class="btn btn-primario" <?php echo $tabla_ok ? '' : 'disabled'; ?>><?php echo $en_edicion ? 'Guardar cambios' : 'Crear usuario'; ?></button>\r
                <?php if ($en_edicion) { ?><a class="btn btn-ghost" href="usuarios.php">Cancelar</a><?php } ?>\r
            </div>\r
        </form>\r
        <p class="muted small" style="margin-top:14px">Roles: <b>Administrador</b> lo ve y lo hace todo; <b>Editor</b> ve sus cuentas y cambia estados y notas; <b>Lector</b> solo ve sus cuentas.</p>\r
    </section>\r
\r
    <section class="tarjeta">\r
        <div class="tabla-wrap">\r
            <table class="tabla tabla-chica">\r
                <thead><tr><th>Usuario</th><th>Rol</th><th>Cuentas</th><th>Último ingreso</th><th></th></tr></thead>\r
                <tbody>\r
                <?php if (empty($usuarios)) { ?>\r
                    <tr><td colspan="5" class="vacio">Aún no hay usuarios en la base. Los de <b>config.local.php</b> siguen entrando como administradores.</td></tr>\r
                <?php } foreach ($usuarios as $u) {\r
                    $ctas = isset($permisos[(int)$u['id']]) ? $permisos[(int)$u['id']] : array(); ?>\r
                    <tr class="<?php echo (int)$u['activo'] === 1 ? '' : 'inactivo'; ?>">\r
                        <td><b><?php echo rt_h($u['usuario']); ?></b><br><small class="muted"><?php echo rt_h($u['nombre']); ?></small></td>\r
                        <td><span class="chip chip-rol-<?php echo rt_h($u['rol']); ?>"><?php echo rt_h(isset(US_ROLES[$u['rol']]) ? US_ROLES[$u['rol']] : $u['rol']); ?></span>\r
                            <?php if ((int)$u['activo'] !== 1) { ?><span class="chip chip-reaparece">desactivado</span><?php } ?></td>\r
                        <td><?php if ($u['rol'] === 'admin') { ?><span class="muted small">todas</span><?php } elseif (empty($ctas)) { ?><span class="muted small">ninguna</span><?php } else {\r
                            foreach ($ctas as $c) { ?><span class="chip chip-cuenta"><?php echo rt_h(isset($cuentas[$c]) ? $cuentas[$c] : $c); ?></span> <?php } } ?></td>\r
                        <td class="col-fecha"><?php echo $u['ultimo_ingreso'] ? rt_h($u['ultimo_ingreso']) : '<span class="muted">nunca</span>'; ?></td>\r
                        <td><a class="btn btn-mini" href="usuarios.php?editar=<?php echo (int)$u['id']; ?>">Editar</a></td>\r
                    </tr>\r
                <?php } ?>\r
                </tbody>\r
            </table>\r
        </div>\r
    </section>\r
</div>\r
<?php rt_cierre_main(); ?>\r
</body>\r
</html>\r
`;const v$3="playground-log",d$1=(r,...e)=>{T$1.dispatchEvent(new CustomEvent(v$3,{detail:{log:r,args:e}}))},E$1=(r,...e)=>{switch(typeof r.message=="string"?Reflect.set(r,"message",c$1(r.message)):r.message.message&&typeof r.message.message=="string"&&Reflect.set(r.message,"message",c$1(r.message.message)),r.severity){case o.Debug:console.debug(r.message,...e);break;case o.Info:console.info(r.message,...e);break;case o.Warn:console.warn(r.message,...e);break;case o.Error:console.error(r.message,...e);break;case o.Fatal:console.error(r.message,...e);break;default:console.log(r.message,...e)}},w$1=r=>r instanceof Error?[r.message,r.stack].join(`
`):JSON.stringify(r,null,2),g$2=[],f=r=>{g$2.push(r)},l=r=>{if(r.raw===!0)f(r.message);else{const e=M$1(typeof r.message=="object"?w$1(r.message):r.message,r.severity,r.prefix??n.JS);f(e)}},o={Fatal:{},Error:{name:"error",level:1},Warn:{name:"warn",level:2},Log:{name:"log",level:3},Info:{name:"info",level:4},Debug:{name:"debug",level:5}},n={JS:"JavaScript"};let b$3=class extends EventTarget{constructor(e=[]){super(),this.fatalErrorEvent="playground-fatal-error",this.severity=o.Info,this.handlers=e}getLogs(){return this.handlers.includes(l)?[...g$2]:(this.error(`Logs aren't stored because the logToMemory handler isn't registered.
				If you're using a custom logger instance, make sure to register logToMemory handler.
			`),[])}logMessage(e,...a){const t={...e,severity:e.severity??o.Log};for(const s of this.handlers)t.severity.level<=this.severity.level&&s(t,...a)}setSeverityFilterLevel(e){this.severity=e}log(e,...a){this.logMessage({message:e,severity:o.Log,prefix:n.JS,raw:!1},...a)}debug(e,...a){this.logMessage({message:e,severity:o.Debug,prefix:n.JS,raw:!1},...a)}info(e,...a){this.logMessage({message:e,severity:o.Info,prefix:n.JS,raw:!1},...a)}warn(e,...a){this.logMessage({message:e,severity:o.Warn,prefix:n.JS,raw:!1},...a)}error(e,...a){this.logMessage({message:e,severity:o.Error,prefix:n.JS,raw:!1},...a)}};const P$3=()=>[l,E$1,d$1],T$1=new b$3(P$3()),c$1=r=>r.replace(/\t/g,""),M$1=(r,e,a)=>{const t=new Date,s=new Intl.DateTimeFormat("en-GB",{year:"numeric",month:"short",day:"2-digit",timeZone:"UTC"}).format(t).replace(/ /g,"-"),i=new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:!1,timeZone:"UTC",timeZoneName:"short"}).format(t),$=s+" "+i;return r=c$1(r),`[${$}] ${a} ${e.name}: ${r}`},m$2=Symbol("SleepFinished");function b$2(r){return new Promise(e=>{setTimeout(()=>e(m$2),r)})}class E extends Error{constructor(){super("Acquiring lock timed out")}}let v$2=class{constructor({concurrency:e,timeout:a}){this._running=0,this.concurrency=e,this.timeout=a,this.queue=[]}get remaining(){return this.concurrency-this.running}get running(){return this._running}async acquire(){if(this._running>=this.concurrency){const a=new Promise(t=>{this.queue.push(t)});if(this.timeout!==void 0){const t=this.queue.at(-1);if(await Promise.race([a,b$2(this.timeout)])===m$2)throw this.queue.splice(this.queue.indexOf(t),1),new E}else await a}this._running++;let e=!1;return()=>{e||(e=!0,this._running--,this.queue.length>0&&this.queue.shift()())}}async run(e){const a=await this.acquire();try{return await e()}finally{a()}}};function g$1(...r){function e(i){return i.substring(i.length-1)==="/"}let a=r.join("/");const t=a[0]==="/",s=e(a);return a=c(a),!a&&!t&&(a="."),a&&s&&!e(a)&&(a+="/"),a}function j$2(r,e){const a=c(g$1(r,e));return y$2(r,a)?a:void 0}function W$1(r){if(r==="/")return"/";r=c(r);const e=r.lastIndexOf("/");return e===-1?"":e===0?"/":r.substr(0,e)}function F$2(r){if(r==="/")return"/";r=c(r);const e=r.lastIndexOf("/");return e===-1?r:r.substr(e+1)}function c(r){const e=r[0]==="/";return r=P$2(r.split("/").filter(a=>!!a),!e).join("/"),(e?"/":"")+r.replace(/\/$/,"")}function P$2(r,e){let a=0;for(let t=r.length-1;t>=0;t--){const s=r[t];s==="."?r.splice(t,1):s===".."?(r.splice(t,1),a++):a&&(r.splice(t,1),a--)}if(e)for(;a;a--)r.unshift("..");return r}function y$2(r,e){return r==="/"?!0:(r=c(r),e=c(e),e.startsWith(r+"/")||e===r)}class w{constructor(){this.listeners={}}emit(e,a){this.listeners[e]&&this.listeners[e].forEach(function(t){t(a)})}on(e,a){this.listeners[e]||(this.listeners[e]=[]),this.listeners[e].push(a)}once(e,a){const t=(...s)=>{this.off(e,t),a(...s)};this.on(e,t)}off(e,a){this.listeners[e]&&(this.listeners[e]=this.listeners[e].filter(t=>t!==a))}}function x$1(r){let e=0,a="";const t=[];let s="";for(let i=0;i<r.length;i++){const $=r[i];$==="\\"?((r[i+1]==='"'||r[i+1]==="'")&&i++,s+=r[i]):e===0?$==='"'||$==="'"?(e=1,a=$):$.match(/\s/)?(s.trim().length&&t.push(s.trim()),s=$):t.length&&!s?s=t.pop()+$:s+=$:e===1&&($===a?(e=0,a=""):s+=$)}return s&&t.push(s.trim()),t}let h$1=class extends w{constructor(e){if(super(),this.buffer=[],this.writing=!1,this.ended=!1,this.length=0,!e.write)throw new Error("WritablePolyfill requires write option");this._write=e.write,this.highWaterMark=e.highWaterMark??16*1024,this.decodeStrings=e.decodeStrings??!0,this.defaultEncoding=e.defaultEncoding??"utf8",this.defer=typeof queueMicrotask=="function"?queueMicrotask:a=>setTimeout(a,0)}write(e,a=this.defaultEncoding,t=()=>{}){if(typeof a=="function"&&(t=a,a=this.defaultEncoding),this.ended){const i=new Error("write after end"),$=this.defer;return $(()=>t(i)),this.emit("error",i),!1}if(this.decodeStrings&&typeof e=="string"){if(typeof Buffer<"u"&&typeof Buffer.from=="function")e=Buffer.from(e,a);else if(typeof TextEncoder<"u")e=new TextEncoder().encode(e);else throw new Error("String chunks are not supported in this environment: Buffer and TextEncoder are unavailable.");a="buffer"}this.length+=e.length??1;const s=this.length>=this.highWaterMark;return this.buffer.push({chunk:e,encoding:a,cb:t}),this.writing||this._clearBuffer(),!s}end(e,a,t){typeof e=="function"?(t=e,e=void 0):typeof a=="function"&&(t=a,a=void 0),e!==void 0&&this.write(e,a,()=>{}),this.ended=!0,this.writing||this._clearBuffer(),t&&this.defer(t)}cork(){}uncork(){}setDefaultEncoding(e){return this.defaultEncoding=e,this}_clearBuffer(){const e=this.buffer.shift();if(!e){this.ended&&this.emit("finish");return}this.writing=!0,this._write(e.chunk,e.encoding,a=>{this.writing=!1,this.length-=e.chunk.length??1,a&&this.emit("error",a),e.cb(a),this.buffer.length?this._clearBuffer():(this.length<this.highWaterMark&&this.emit("drain"),this.ended&&this.emit("finish"))})}};function S$2(r){return function(e,a=[],t={}){const s=new T,i=new _$1(s);return setTimeout(async()=>{let $=[];if(a.length)$=[e,...a];else if(typeof e=="string")$=x$1(e);else if(Array.isArray(e))$=e;else throw new Error("Invalid command ",e);try{const C=r($,i,t);if(typeof C!="object"||C===null||!("then"in C))throw new Error(`The program callback passed to createSpawnHandler() did not return a promise. It indicates there's a bug in your code. The callback must return a promise. PHP cannot interact with program that synchronously exists at the end of the proc_open() call. All the streams would be closed already. Make sure to put an "await new Promise(resolve => setTimeout(resolve, 1))before calling processApi.exit(0) in your callback to let PHP catch up with the stdout data.`);if(i.exited)throw new Error(`The program callback passed to createSpawnHandler() exited synchronously. It indicates there's a bug in your code. The callback must return a promise. PHP cannot interact with program that synchronously exists at the end of the proc_open() call. All the streams would be closed already. Make sure to put an "await new Promise(resolve => setTimeout(resolve, 1))before calling processApi.exit(0) in your callback to let PHP catch up with the stdout data.`);s.emit("spawn",!0),await C}catch(C){s.emit("error",C),typeof C=="object"&&C!==null&&"message"in C&&typeof C.message=="string"&&i.stderr(C.message),i.exit(1)}}),s}}let _$1=class extends w{constructor(e){super(),this.exited=!1,this.stdinBuffer=[],this.childProcess=e,e.on("stdin",a=>{this.stdinBuffer?this.stdinBuffer.push(a.slice()):this.emit("stdin",a)})}stdinEnd(){this.childProcess.stdin.ended||this.childProcess.stdin.end()}stdout(e){this.childProcess.stdout.write(e)}stdoutEnd(){this.childProcess.stdout.ended||this.childProcess.stdout.end()}stderr(e){this.childProcess.stderr.write(e)}stderrEnd(){this.childProcess.stderr.ended||this.childProcess.stderr.end()}notifySpawn(){this.childProcess.emit("spawn",!0)}exit(e){this.exited||(this.exited=!0,this.stdinEnd(),this.stdoutEnd(),this.stderrEnd(),this.childProcess.emit("exit",e))}on(e,a){if(super.on(e,a),e==="stdin"&&this.stdinBuffer){for(let t=0;t<this.stdinBuffer.length;t++)this.emit("stdin",this.stdinBuffer[t]);this.stdinBuffer=null}}},M=9743;class T extends w{constructor(e=M++){super(),this.pid=e;const a=this;this.stdout=new h$1({write(t,s,i){a.stdout.emit("data",t),i()}}),this.stderr=new h$1({write:(t,s,i)=>{a.stderr.emit("data",t),i()}}),this.stdin=new h$1({write:(t,s,i)=>{a.emit("stdin",t),i()}})}}const A$1=Symbol.for("@php-wasm/php-event-stdin-transfer");function D$2(r){let e=0;r.forEach(s=>e+=s.length);const a=new Uint8Array(e);let t=0;return r.forEach(s=>{a.set(s,t),t+=s.length}),a}function V$1(r){return D$2(r.map(e=>new Uint8Array(e))).buffer}var ini,hasRequiredIni;function requireIni(){if(hasRequiredIni)return ini;hasRequiredIni=1;const{hasOwnProperty:r}=Object.prototype,e=(C,L={})=>{typeof L=="string"&&(L={section:L}),L.align=L.align===!0,L.newline=L.newline===!0,L.sort=L.sort===!0,L.whitespace=L.whitespace===!0||L.align===!0,L.platform=L.platform||typeof process<"u"&&process.platform,L.bracketedArray=L.bracketedArray!==!1;const H=L.platform==="win32"?`\r
`:`
`,N=L.whitespace?" = ":"=",Y=[],pe=L.sort?Object.keys(C).sort():Object.keys(C);let de=0;L.align&&(de=i(pe.filter($e=>C[$e]===null||Array.isArray(C[$e])||typeof C[$e]!="object").map($e=>Array.isArray(C[$e])?`${$e}[]`:$e).concat([""]).reduce(($e,Ae)=>i($e).length>=i(Ae).length?$e:Ae)).length);let fe="";const Ne=L.bracketedArray?"[]":"";for(const $e of pe){const Ae=C[$e];if(Ae&&Array.isArray(Ae))for(const Oe of Ae)fe+=i(`${$e}${Ne}`).padEnd(de," ")+N+i(Oe)+H;else Ae&&typeof Ae=="object"?Y.push($e):fe+=i($e).padEnd(de," ")+N+i(Ae)+H}L.section&&fe.length&&(fe="["+i(L.section)+"]"+(L.newline?H+H:H)+fe);for(const $e of Y){const Ae=a($e,".").join("\\."),Oe=(L.section?L.section+".":"")+Ae,je=e(C[$e],{...L,section:Oe});fe.length&&je.length&&(fe+=H),fe+=je}return fe};function a(C,L){var H=0,N=0,Y=0,pe=[];do if(Y=C.indexOf(L,H),Y!==-1){if(H=Y+L.length,Y>0&&C[Y-1]==="\\")continue;pe.push(C.slice(N,Y)),N=Y+L.length}while(Y!==-1);return pe.push(C.slice(N)),pe}const t=(C,L={})=>{L.bracketedArray=L.bracketedArray!==!1;const H=Object.create(null);let N=H,Y=null;const pe=/^\[([^\]]*)\]\s*$|^([^=]+)(=(.*))?$/i,de=C.split(/[\r\n]+/g),fe={};for(const $e of de){if(!$e||$e.match(/^\s*[;#]/)||$e.match(/^\s*$/))continue;const Ae=$e.match(pe);if(!Ae)continue;if(Ae[1]!==void 0){if(Y=$(Ae[1]),Y==="__proto__"){N=Object.create(null);continue}N=H[Y]=H[Y]||Object.create(null);continue}const Oe=$(Ae[2]);let je;L.bracketedArray?je=Oe.length>2&&Oe.slice(-2)==="[]":(fe[Oe]=(fe?.[Oe]||0)+1,je=fe[Oe]>1);const qe=je?Oe.slice(0,-2):Oe;if(qe==="__proto__")continue;const Qe=Ae[3]?$(Ae[4]):!0,Je=Qe==="true"||Qe==="false"||Qe==="null"?JSON.parse(Qe):Qe;je&&(r.call(N,qe)?Array.isArray(N[qe])||(N[qe]=[N[qe]]):N[qe]=[]),Array.isArray(N[qe])?N[qe].push(Je):N[qe]=Je}const Ne=[];for(const $e of Object.keys(H)){if(!r.call(H,$e)||typeof H[$e]!="object"||Array.isArray(H[$e]))continue;const Ae=a($e,".");N=H;const Oe=Ae.pop(),je=Oe.replace(/\\\./g,".");for(const qe of Ae)qe!=="__proto__"&&((!r.call(N,qe)||typeof N[qe]!="object")&&(N[qe]=Object.create(null)),N=N[qe]);N===H&&je===Oe||(N[je]=H[$e],Ne.push($e))}for(const $e of Ne)delete H[$e];return H},s=C=>C.startsWith('"')&&C.endsWith('"')||C.startsWith("'")&&C.endsWith("'"),i=C=>typeof C!="string"||C.match(/[=\r\n]/)||C.match(/^\[/)||C.length>1&&s(C)||C!==C.trim()?JSON.stringify(C):C.split(";").join("\\;").split("#").join("\\#"),$=C=>{if(C=(C||"").trim(),s(C)){C.charAt(0)==="'"&&(C=C.slice(1,-1));try{C=JSON.parse(C)}catch{}}else{let L=!1,H="";for(let N=0,Y=C.length;N<Y;N++){const pe=C.charAt(N);if(L)"\\;#".indexOf(pe)!==-1?H+=pe:H+="\\"+pe,L=!1;else{if(";#".indexOf(pe)!==-1)break;pe==="\\"?L=!0:H+=pe}}return L&&(H+="\\"),H.trim()}return C};return ini={parse:t,decode:t,stringify:e,encode:e,safe:i,unsafe:$},ini}var iniExports=requireIni();ReadableStream.prototype[Symbol.asyncIterator]||(ReadableStream.prototype[Symbol.asyncIterator]=async function*(){const r=this.getReader();try{for(;;){const{done:e,value:a}=await r.read();if(e)return;yield a}}finally{r.releaseLock()}},ReadableStream.prototype.iterate=ReadableStream.prototype[Symbol.asyncIterator]);new v$2({concurrency:10});var define_process_env_default={},ve=r=>{throw TypeError(r)},he$1=(r,e,a)=>e.has(r)||ve("Cannot "+a),u=(r,e,a)=>(he$1(r,e,"read from private field"),a?a.call(r):e.get(r)),_=(r,e,a)=>e.has(r)?ve("Cannot add the same private member more than once"):e instanceof WeakSet?e.add(r):e.set(r,a),x=(r,e,a,t)=>(he$1(r,e,"write to private field"),e.set(r,a),a),v$1=(r,e,a)=>(he$1(r,e,"access private method"),a);class ErrnoError extends Error{constructor(e,a,t){super(a,t),this.name="ErrnoError",this.errno=e}}const FileErrorCodes={0:"No error occurred. System call completed successfully.",1:"Argument list too long.",2:"Permission denied.",3:"Address in use.",4:"Address not available.",5:"Address family not supported.",6:"Resource unavailable, or operation would block.",7:"Connection already in progress.",8:"Bad file descriptor.",9:"Bad message.",10:"Device or resource busy.",11:"Operation canceled.",12:"No child processes.",13:"Connection aborted.",14:"Connection refused.",15:"Connection reset.",16:"Resource deadlock would occur.",17:"Destination address required.",18:"Mathematics argument out of domain of function.",19:"Reserved.",20:"File exists.",21:"Bad address.",22:"File too large.",23:"Host is unreachable.",24:"Identifier removed.",25:"Illegal byte sequence.",26:"Operation in progress.",27:"Interrupted function.",28:"Invalid argument.",29:"I/O error.",30:"Socket is connected.",31:"There is a directory under that path.",32:"Too many levels of symbolic links.",33:"File descriptor value too large.",34:"Too many links.",35:"Message too large.",36:"Reserved.",37:"Filename too long.",38:"Network is down.",39:"Connection aborted by network.",40:"Network unreachable.",41:"Too many files open in system.",42:"No buffer space available.",43:"No such device.",44:"There is no such file or directory OR the parent directory does not exist.",45:"Executable file format error.",46:"No locks available.",47:"Reserved.",48:"Not enough space.",49:"No message of the desired type.",50:"Protocol not available.",51:"No space left on device.",52:"Function not supported.",53:"The socket is not connected.",54:"Not a directory or a symbolic link to a directory.",55:"Directory not empty.",56:"State not recoverable.",57:"Not a socket.",58:"Not supported, or operation not supported on socket.",59:"Inappropriate I/O control operation.",60:"No such device or address.",61:"Value too large to be stored in data type.",62:"Previous owner died.",63:"Operation not permitted.",64:"Broken pipe.",65:"Protocol error.",66:"Protocol not supported.",67:"Protocol wrong type for socket.",68:"Result too large.",69:"Read-only file system.",70:"Invalid seek.",71:"No such process.",72:"Reserved.",73:"Connection timed out.",74:"Text file busy.",75:"Cross-device link.",76:"Extension: Capabilities insufficient."};function getEmscriptenFsError(r){const e=typeof r=="object"?r?.errno:null;if(e in FileErrorCodes)return FileErrorCodes[e]}function rethrowFileSystemError(r=""){return function(e){return function(...a){try{return e.apply(this,a)}catch(t){const s=typeof t=="object"?t?.errno:null;if(s in FileErrorCodes){const i=FileErrorCodes[s],$=typeof a[1]=="string"?a[1]:null,C=$!==null?r.replaceAll("{path}",$):r;throw new ErrnoError(s,`${C}: ${i}`,{cause:t})}throw t}}}}class FSHelpers{static readFileAsText(e,a){return new TextDecoder().decode(FSHelpers.readFileAsBuffer(e,a))}static readFileAsBuffer(e,a){return e.readFile(a)}static writeFile(e,a,t){e.writeFile(a,t)}static unlink(e,a){e.unlink(a)}static mv(e,a,t){try{const s=e.lookupPath(a).node.mount,i=FSHelpers.fileExists(e,t)?e.lookupPath(t).node.mount:e.lookupPath(W$1(t)).node.mount;s.mountpoint!==i.mountpoint?(FSHelpers.copyRecursive(e,a,t),FSHelpers.isDir(e,a)?FSHelpers.rmdir(e,a,{recursive:!0}):e.unlink(a)):e.rename(a,t)}catch(s){const i=getEmscriptenFsError(s);throw i?new Error(`Could not move ${a} to ${t}: ${i}`,{cause:s}):s}}static rmdir(e,a,t={recursive:!0}){const s=e.lookupPath(a,{follow:!1});if(s?.node.mount.mountpoint===a)throw new ErrnoError(10);t!=null&&t.recursive&&FSHelpers.listFiles(e,a).forEach(i=>{const $=`${a}/${i}`;!FSHelpers.isSymlink(e,$)&&FSHelpers.isDir(e,$)?FSHelpers.rmdir(e,$,t):FSHelpers.unlink(e,$)}),e.getPath(e.lookupPath(a).node)===e.cwd()&&e.chdir(g$1(e.cwd(),"..")),e.rmdir(a)}static listFiles(e,a,t={prependPath:!1}){if(!FSHelpers.fileExists(e,a))return[];try{const s=e.readdir(a).filter(i=>i!=="."&&i!=="..");if(t.prependPath){const i=a.replace(/\/$/,"");return s.map($=>`${i}/${$}`)}return s}catch(s){return T$1.error(s,{path:a}),[]}}static isDir(e,a){return FSHelpers.fileExists(e,a)?e.isDir(e.lookupPath(a,{follow:!0}).node.mode):!1}static isFile(e,a){return FSHelpers.fileExists(e,a)?e.isFile(e.lookupPath(a,{follow:!0}).node.mode):!1}static symlink(e,a,t){return e.symlink(a,t)}static isSymlink(e,a){return FSHelpers.fileExists(e,a)?e.isLink(e.lookupPath(a).node.mode):!1}static readlink(e,a){return e.readlink(a)}static realpath(e,a){return e.lookupPath(a,{follow:!0}).path}static fileExists(e,a){try{return e.lookupPath(a),!0}catch{return!1}}static mkdir(e,a){e.mkdirTree(a)}static copyRecursive(e,a,t){try{const s=e.lookupPath(a).node;if(e.isDir(s.mode)){if(a===t||t.startsWith(`${a}/`))throw new ErrnoError(28);e.mkdirTree(t);const i=e.readdir(a).filter($=>$!=="."&&$!=="..");for(const $ of i)FSHelpers.copyRecursive(e,g$1(a,$),g$1(t,$))}else e.isLink(s.mode)?e.symlink(e.readlink(a),t):e.writeFile(t,e.readFile(a))}catch(s){const i=getEmscriptenFsError(s);throw i?new Error(`Could not copy ${a} to ${t}: ${i}`,{cause:s}):s}}}FSHelpers.readFileAsText=rethrowFileSystemError('Could not read "{path}"')(FSHelpers.readFileAsText);FSHelpers.readFileAsBuffer=rethrowFileSystemError('Could not read "{path}"')(FSHelpers.readFileAsBuffer);FSHelpers.writeFile=rethrowFileSystemError('Could not write to "{path}"')(FSHelpers.writeFile);FSHelpers.unlink=rethrowFileSystemError('Could not unlink "{path}"')(FSHelpers.unlink);FSHelpers.rmdir=rethrowFileSystemError('Could not remove directory "{path}"')(FSHelpers.rmdir);FSHelpers.listFiles=rethrowFileSystemError('Could not list files in "{path}"')(FSHelpers.listFiles);FSHelpers.isDir=rethrowFileSystemError('Could not stat "{path}"')(FSHelpers.isDir);FSHelpers.isFile=rethrowFileSystemError('Could not stat "{path}"')(FSHelpers.isFile);FSHelpers.realpath=rethrowFileSystemError('Could not stat "{path}"')(FSHelpers.realpath);FSHelpers.fileExists=rethrowFileSystemError('Could not stat "{path}"')(FSHelpers.fileExists);FSHelpers.mkdir=rethrowFileSystemError('Could not create directory "{path}"')(FSHelpers.mkdir);function isExitCode(r){return r instanceof Error?r?.name==="ExitStatus"&&"status"in r:!1}const RuntimeId=Symbol("RuntimeId"),loadedRuntimes=new Map;let lastRuntimeId=0;async function loadPHPRuntime(r,...e){const a=Object.assign({},...e),[t,s,i]=makePromise(),$=r.init(currentJsRuntime,{onAbort(H){i(H),T$1.error(H)},ENV:{},locateFile:H=>H,...a,noInitialRun:!0,onRuntimeInitialized(){a.onRuntimeInitialized&&a.onRuntimeInitialized($),s()}});await t;const C=a.phpWasmAsyncMode??r.phpWasmAsyncMode;C&&($.phpWasmAsyncMode=C);const L=++lastRuntimeId;return $.FS,$.id=L,$.originalExit=$._exit,$._exit=function(H){return $.outboundNetworkProxyServer&&($.outboundNetworkProxyServer.close(),$.outboundNetworkProxyServer.closeAllConnections()),loadedRuntimes.delete(L),$.originalExit(H)},$[RuntimeId]=L,loadedRuntimes.set(L,$),L}function popLoadedRuntime(r,{dangerouslyKeepTheRuntimeInTheMap:e=!1}={}){var a;const t=loadedRuntimes.get(r);if(!t)throw new Error(`Runtime with id ${r} not found`);if(e){if(!((a=process==null?void 0:define_process_env_default)!=null&&a.TEST))throw new Error("Cannot pop runtime in non-test environment");return t}return loadedRuntimes.delete(r),t}const currentJsRuntime=(function(){var r;return typeof process<"u"&&((r=process.release)==null?void 0:r.name)==="node"?"NODE":typeof window<"u"?"WEB":typeof WorkerGlobalScope<"u"&&self instanceof WorkerGlobalScope?"WORKER":"NODE"})(),makePromise=()=>{const r=[],e=new Promise((a,t)=>{r.push(a,t)});return r.unshift(e),r},responseTexts={500:"Internal Server Error",502:"Bad Gateway",404:"Not Found",403:"Forbidden",401:"Unauthorized",400:"Bad Request",301:"Moved Permanently",302:"Found",307:"Temporary Redirect",308:"Permanent Redirect",204:"No Content",201:"Created",200:"OK"};var re,se;const le$1=class _r{constructor(e,a,t,s){_(this,re),_(this,se),this.cachedParsedHeaders=null,this.cachedStdoutBytes=null,this.cachedStderrText=null;const[i,$]=e.tee();x(this,re,i),x(this,se,$),this.stdout=a,this.stderr=t,this.exitCode=s}static fromPHPResponse(e){const a=new ReadableStream({start(C){C.enqueue(e.bytes),C.close()}}),t=[];for(const[C,L]of Object.entries(e.headers))for(const H of L)t.push(`${C}: ${H}`);const s=JSON.stringify({status:e.httpStatusCode,headers:t}),i=new ReadableStream({start(C){C.enqueue(new TextEncoder().encode(s)),C.close()}}),$=new ReadableStream({start(C){e.errors.length>0&&C.enqueue(new TextEncoder().encode(e.errors)),C.close()}});return new _r(i,a,$,Promise.resolve(e.exitCode))}static forHttpCode(e,a=""){return _r.fromPHPResponse(PHPResponse.forHttpCode(e,a))}getHeadersStream(){return u(this,re)}async ok(){try{const e=await this.httpStatusCode;return e>=200&&e<400}catch{return!1}}get finished(){return Promise.allSettled([this.exitCode.finally(()=>{})]).then(()=>{})}get headers(){return this.getParsedHeaders().then(e=>e.headers)}get httpStatusCode(){return this.getParsedHeaders().then(e=>e.httpStatusCode).then(e=>e!==void 0?e:this.getParsedHeaders().then(a=>a.httpStatusCode,()=>200)).catch(()=>500)}get stdoutText(){return this.stdoutBytes.then(e=>new TextDecoder().decode(e))}get stdoutBytes(){return this.cachedStdoutBytes||(this.cachedStdoutBytes=streamToBytes(this.stdout)),this.cachedStdoutBytes}get stderrText(){return this.cachedStderrText||(this.cachedStderrText=streamToText(this.stderr)),this.cachedStderrText}async getParsedHeaders(){return this.cachedParsedHeaders||(this.cachedParsedHeaders=parseHeadersStream(u(this,se))),await this.cachedParsedHeaders}};re=new WeakMap,se=new WeakMap;let StreamedPHPResponse=le$1;async function parseHeadersStream(r){const e=await streamToText(r);let a;try{a=JSON.parse(e)}catch{return{headers:{},httpStatusCode:200}}const t={};for(const s of a.headers){if(!s.includes(": "))continue;const i=s.indexOf(": "),$=s.substring(0,i).toLowerCase(),C=s.substring(i+2);$ in t||(t[$]=[]),t[$].push(C)}return{headers:t,httpStatusCode:a.status}}async function streamToText(r){const e=r.pipeThrough(new TextDecoderStream).getReader(),a=[];for(;;){const{done:t,value:s}=await e.read();if(t)return a.join("");s&&a.push(s)}}async function streamToBytes(r){const e=r.getReader(),a=[];for(;;){const{done:t,value:s}=await e.read();if(t){const i=a.reduce((L,H)=>L+H.byteLength,0),$=new Uint8Array(i);let C=0;for(const L of a)$.set(L,C),C+=L.byteLength;return $}s&&a.push(s)}}class PHPResponse{constructor(e,a,t,s="",i=0){this.httpStatusCode=e,this.headers=a,this.bytes=t,this.exitCode=i,this.errors=s}static forHttpCode(e,a=""){return new PHPResponse(e,{},new TextEncoder().encode(a||responseTexts[e]||""))}static fromRawData(e){return new PHPResponse(e.httpStatusCode,e.headers,e.bytes,e.errors,e.exitCode)}static async fromStreamedResponse(e){return await e.finished,new PHPResponse(await e.httpStatusCode,await e.headers,await e.stdoutBytes,await e.stderrText,await e.exitCode)}ok(){return this.httpStatusCode>=200&&this.httpStatusCode<400}toRawData(){return{headers:this.headers,bytes:this.bytes,errors:this.errors,exitCode:this.exitCode,httpStatusCode:this.httpStatusCode}}get json(){return JSON.parse(this.text)}get text(){return new TextDecoder().decode(this.bytes)}}var _a;const kError=Symbol("error"),kMessage=Symbol("message");class ErrorEvent2 extends(_a=Event,_a){constructor(e,a={}){super(e),this[kError]=a.error===void 0?null:a.error,this[kMessage]=a.message===void 0?"":a.message}get error(){return this[kError]}get message(){return this[kMessage]}}Object.defineProperty(ErrorEvent2.prototype,"error",{enumerable:!0});Object.defineProperty(ErrorEvent2.prototype,"message",{enumerable:!0});const ErrorEvent=typeof globalThis.ErrorEvent=="function"?globalThis.ErrorEvent:ErrorEvent2;class UnhandledRejectionsTarget extends EventTarget{constructor(){super(...arguments),this.listenersCount=0}addEventListener(e,a,t){++this.listenersCount,super.addEventListener(e,a,t)}removeEventListener(e,a,t){--this.listenersCount,super.removeEventListener(e,a,t)}hasListeners(){return this.listenersCount>0}}function improveWASMErrorReporting(r){const e=new UnhandledRejectionsTarget;for(const a in r.wasmExports)if(typeof r.wasmExports[a]=="function"){const t=r.wasmExports[a];r.wasmExports[a]=function(...s){var i;try{return t(...s)}catch($){if(!($ instanceof Error))throw $;r.lastAsyncifyStackSource&&($.cause=r.lastAsyncifyStackSource);const C=clarifyErrorMessage($,(i=r.lastAsyncifyStackSource)==null?void 0:i.stack);if(e.hasListeners()){$.message=C;const L=new ErrorEvent("error",{error:$});throw e.dispatchEvent(L),$}throw(!isExitCode($)||$.status!==0)&&showCriticalErrorBox(C),$}}}return e}let functionsMaybeMissingFromAsyncify=[];function getFunctionsMaybeMissingFromAsyncify(){return functionsMaybeMissingFromAsyncify}function clarifyErrorMessage(r,e){if(r.message==="unreachable"){let a=UNREACHABLE_ERROR;e||(a+=`

This stack trace is lacking. For a better one initialize 
the PHP runtime with debug: true, e.g. loadNodeRuntime('8.1', { emscriptenOptions: { debug: true } }).

`);const t=new Set(extractPHPFunctionsFromStack(e||""));let s=r;do{for(const i of extractPHPFunctionsFromStack(s.stack||""))t.add(i);s=s.cause}while(s);functionsMaybeMissingFromAsyncify=Array.from(t);for(const i of t)a+=`    * ${i}
`;return a+=`Original error message: ${r.message}
`,a}return r.message}const UNREACHABLE_ERROR=`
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

`,redBg="\x1B[41m",bold="\x1B[1m",reset="\x1B[0m",eol="\x1B[K";let logged=!1;function showCriticalErrorBox(r){if(!logged&&(logged=!0,!(r!=null&&r.trim().startsWith("Program terminated with exit")))){T$1.log(`${redBg}
${eol}
${bold}  WASM ERROR${reset}${redBg}`);for(const e of r.split(`
`))T$1.log(`${eol}  ${e} `);T$1.log(`${reset}`)}}function extractPHPFunctionsFromStack(r){try{const e=r.split(`
`).slice(1).map(a=>{const t=a.trim().substring(3).split(" ");return{fn:t.length>=2?t[0]:"<unknown>",isWasm:a.includes("wasm:/")}}).filter(({fn:a,isWasm:t})=>t&&!a.startsWith("dynCall_")&&!a.startsWith("invoke_")).map(({fn:a})=>a);return Array.from(new Set(e))}catch{return[]}}const STRING="string",NUMBER="number",__private__dont__use=Symbol("__private__dont__use");class PHPExecutionFailureError extends Error{constructor(e,a,t){super(e),this.response=a,this.source=t}}class MountStillActiveError extends Error{constructor(e){super("The filesystem could not be flushed and remains mounted.",{cause:e}),this.name="MountStillActiveError"}}const PHP_INI_PATH="/internal/shared/php.ini",AUTO_PREPEND_SCRIPT="/internal/shared/auto_prepend_file.php",OPCACHE_FILE_FOLDER="/internal/shared/opcache";var Q,z,G$1,j$1,J,W,K,ne,k$2,y$1,me$1,Ee,xe,Se$1,ke,Fe,Re$1,be$1,He,ye$1,Te,ge$1,Pe$1;class PHP{constructor(r){_(this,y$1),_(this,Q),_(this,z,!1),_(this,G$1,null),_(this,j$1,new Map([["*",new Set]])),_(this,J,[]),_(this,W,{}),_(this,K),_(this,ne,new Map),_(this,k$2,{enabled:!1,recreateRuntime:()=>0,needsRotating:!1,maxRequests:400,requestsMade:0}),this.semaphore=new v$2({concurrency:1}),r!==void 0&&this.initializeRuntime(r),this.addEventListener("request.error",e=>{e.source==="php-wasm"&&(u(this,k$2).needsRotating=!0)})}addEventListener(r,e){u(this,j$1).has(r)||u(this,j$1).set(r,new Set),u(this,j$1).get(r).add(e)}removeEventListener(r,e){var a;(a=u(this,j$1).get(r))==null||a.delete(e)}dispatchEvent(r){const e=[...u(this,j$1).get(r.type)||[],...u(this,j$1).get("*")||[]];if(e.length===0)return;const a=A$1 in r&&r[A$1]===!0&&"stdin"in r&&typeof ReadableStream<"u"&&r.stdin instanceof ReadableStream;if(e.length>1&&a){let t=r.stdin;for(let s=0;s<e.length-1;s++){const[i,$]=t.tee();t=$,e[s]({...r,stdin:i})}e[e.length-1]({...r,stdin:t});return}for(const t of e)t(r)}onMessage(r){return u(this,J).push(r),async()=>{x(this,J,u(this,J).filter(e=>e!==r))}}async setSpawnHandler(handler){typeof handler=="string"&&(handler=S$2(eval(handler))),x(this,K,handler)}setCommandSpawnHandler(r,e){u(this,ne).set(r,e)}get absoluteUrl(){return this.requestHandler.absoluteUrl}get documentRoot(){return this.requestHandler.documentRoot}pathToInternalUrl(r){return this.requestHandler.pathToInternalUrl(r)}internalUrlToPath(r){return this.requestHandler.internalUrlToPath(r)}initializeRuntime(r){if(this[__private__dont__use])throw new Error("PHP runtime already initialized.");const e=popLoadedRuntime(r);if(!e)throw new Error("Invalid PHP runtime id.");if(this[__private__dont__use]=e,e.spawnProcess=(a,t,s)=>v$1(this,y$1,me$1).call(this,a,t,s),this[__private__dont__use].ccall("wasm_set_phpini_path",null,["string"],[PHP_INI_PATH]),!this.fileExists(PHP_INI_PATH)){const a=["opcache.enable = 1","opcache.enable_cli = 1","opcache.jit = 0","opcache.interned_strings_buffer = 8","opcache.max_accelerated_files = 1000","opcache.memory_consumption = 64","opcache.max_wasted_percentage = 5","opcache.file_cache = "+OPCACHE_FILE_FOLDER,"opcache.file_cache_only = 1","opcache.file_cache_consistency_checks = 1"];this.fileExists(OPCACHE_FILE_FOLDER)||this.mkdir(OPCACHE_FILE_FOLDER),this.writeFile(PHP_INI_PATH,["auto_prepend_file="+AUTO_PREPEND_SCRIPT,"memory_limit=256M","ignore_repeated_errors = 1","error_reporting = E_ALL","display_errors = 1","html_errors = 1","display_startup_errors = On","log_errors = 1","always_populate_raw_post_data = -1","upload_max_filesize = 2000M","post_max_size = 2000M","allow_url_fopen = On","allow_url_include = Off","session.save_path = /home/web_user","implicit_flush = 1","output_buffering = 0","max_execution_time = 0","max_input_time = -1",...a].join(`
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
				`),e.onMessage=async a=>{for(const t of u(this,J)){const s=await t(a);if(s)return s}return""},x(this,G$1,improveWASMErrorReporting(e)),this.dispatchEvent({type:"runtime.initialized"})}async setSapiName(r){if(this[__private__dont__use].ccall("wasm_set_sapi_name",NUMBER,[STRING],[r])!==0)throw new Error("Could not set SAPI name. This can only be done before the PHP WASM module is initialized.Did you already dispatch any requests?");x(this,Q,r)}chdir(r){this[__private__dont__use].FS.chdir(r)}cwd(){return this[__private__dont__use].FS.cwd()}chmod(r,e){this[__private__dont__use].FS.chmod(r,e)}async request(r){if(T$1.debug("PHP.request() is deprecated. Please use new PHPRequestHandler() instead."),!this.requestHandler)throw new Error("No request handler available.");return this.requestHandler.request(r)}async run(r){const e=await this.runStream(r),a=await PHPResponse.fromStreamedResponse(e);if(a.exitCode!==0)throw new PHPExecutionFailureError(`PHP.run() failed with exit code ${a.exitCode}. 

=== Stdout ===
 ${a.text}

=== Stderr ===
 ${a.errors}`,a,"request");return a}async runStream(r){const e=await this.semaphore.acquire();let a;const t=v$1(this,y$1,Pe$1).call(this,async()=>{if(u(this,z)||(await this[__private__dont__use].ccall("php_wasm_init",null,[],[],{isAsync:!0}),x(this,z,!0)),r.scriptPath&&!this.fileExists(r.scriptPath))throw new Error(`The script path "${r.scriptPath}" does not exist.`);v$1(this,y$1,xe).call(this,r.relativeUri||""),v$1(this,y$1,Re$1).call(this,r.method||"GET");const i=normalizeHeaders(r.headers||{}),$=i.host||"example.com:443",C=v$1(this,y$1,Fe).call(this,$,r.protocol||"http");if(v$1(this,y$1,Se$1).call(this,$),v$1(this,y$1,ke).call(this,C),v$1(this,y$1,be$1).call(this,i),r.body&&(a=v$1(this,y$1,He).call(this,r.body)),typeof r.code=="string")this.writeFile("/internal/eval.php",r.code),v$1(this,y$1,ye$1).call(this,"/internal/eval.php");else if(typeof r.scriptPath=="string")v$1(this,y$1,ye$1).call(this,r.scriptPath||"");else throw new TypeError("The request object must have either a `code` or a `scriptPath` property.");const L=v$1(this,y$1,Ee).call(this,r.$_SERVER,i,C);for(const N in L)v$1(this,y$1,Te).call(this,N,L[N]);const H=r.env||{};for(const N in H)v$1(this,y$1,ge$1).call(this,N,H[N]);return await this[__private__dont__use].ccall("wasm_sapi_handle_request",NUMBER,[],[],{async:!0})}),s=()=>{if(a)try{this[__private__dont__use].free(a)}catch(i){T$1.error(i)}e(),this.dispatchEvent({type:"request.end"})};return t.then(i=>(i.finished.finally(s),i),i=>{try{s()}catch{}finally{throw i}})}defineConstant(r,e){let a={};try{a=JSON.parse(this.fileExists("/internal/shared/consts.json")&&this.readFileAsText("/internal/shared/consts.json")||"{}")}catch{}this.writeFile("/internal/shared/consts.json",JSON.stringify({...a,[r]:e}))}mkdir(r){const e=FSHelpers.mkdir(this[__private__dont__use].FS,r);return this.dispatchEvent({type:"filesystem.write"}),e}mkdirTree(r){return FSHelpers.mkdir(this[__private__dont__use].FS,r)}readFileAsText(r){return FSHelpers.readFileAsText(this[__private__dont__use].FS,r)}readFileAsBuffer(r){return FSHelpers.readFileAsBuffer(this[__private__dont__use].FS,r)}writeFile(r,e){const a=FSHelpers.writeFile(this[__private__dont__use].FS,r,e);return this.dispatchEvent({type:"filesystem.write"}),a}unlink(r){const e=FSHelpers.unlink(this[__private__dont__use].FS,r);return this.dispatchEvent({type:"filesystem.write"}),e}mv(r,e){const a=FSHelpers.mv(this[__private__dont__use].FS,r,e);return this.dispatchEvent({type:"filesystem.write"}),a}cp(r,e){const a=FSHelpers.copyRecursive(this[__private__dont__use].FS,r,e);return this.dispatchEvent({type:"filesystem.write"}),a}rmdir(r,e={recursive:!0}){const a=FSHelpers.rmdir(this[__private__dont__use].FS,r,e);return this.dispatchEvent({type:"filesystem.write"}),a}listFiles(r,e={prependPath:!1}){return FSHelpers.listFiles(this[__private__dont__use].FS,r,e)}isDir(r){return FSHelpers.isDir(this[__private__dont__use].FS,r)}isFile(r){return FSHelpers.isFile(this[__private__dont__use].FS,r)}symlink(r,e){return FSHelpers.symlink(this[__private__dont__use].FS,r,e)}isSymlink(r){return FSHelpers.isSymlink(this[__private__dont__use].FS,r)}readlink(r){return FSHelpers.readlink(this[__private__dont__use].FS,r)}realpath(r){return FSHelpers.realpath(this[__private__dont__use].FS,r)}fileExists(r){return FSHelpers.fileExists(this[__private__dont__use].FS,r)}enableRuntimeRotation(r){x(this,k$2,{...u(this,k$2),enabled:!0,recreateRuntime:r.recreateRuntime,maxRequests:r.maxRequests??400})}async rotateRuntime(){if(!u(this,k$2).enabled)throw new Error("Runtime rotation is not enabled. Call enableRuntimeRotation() first.");await this.hotSwapPHPRuntime(await u(this,k$2).recreateRuntime()),u(this,k$2).requestsMade=0,u(this,k$2).needsRotating=!1}async hotSwapPHPRuntime(r){const e=this[__private__dont__use].FS,a=this.listFiles("/").map(C=>`/${C}`),t=e.cwd();e.chdir("/");const s=Object.entries(u(this,W)).map(([C,L])=>({mountHandler:L.mountHandler,mountPointSnapshot:snapshotMountPoint(e,C),vfsPath:C})),i=Object.values(u(this,W)).reverse();for(const C of i)await C.unmount();try{this.exit()}catch{}this.initializeRuntime(r),u(this,Q)&&this.setSapiName(u(this,Q));const $=this[__private__dont__use].FS;for(const C of a)C&&C!=="/request"&&copyMEMFSNodes(e,$,C);for(const{mountHandler:C,mountPointSnapshot:L,vfsPath:H}of s)try{await this.mount(H,C)}catch(N){if(isMissingMountSourceError(N)){restoreMountPointSnapshot($,H,L);continue}if(!isMissingMountTargetPathError(N))throw N;this.mkdir(H),await this.mount(H,C)}try{$.chdir(t)}catch(C){throw new Error(`Failed to restore CWD to ${t} after PHP runtime rotation.`,{cause:C})}}async mount(r,e){const a=await e(this,this[__private__dont__use].FS,r),t={mountHandler:e,unmount:async()=>{try{await a()}catch(s){throw s instanceof MountStillActiveError||delete u(this,W)[r],s}delete u(this,W)[r]}};return u(this,W)[r]=t,async()=>{const s=u(this,W)[r];s?.mountHandler===e&&await s.unmount()}}async cli(r,e={}){if(F$2(r[0]??"")!=="php")return this.subProcess(r,e);u(this,z)&&(u(this,k$2).needsRotating=!0);const a=await this.semaphore.acquire();return await v$1(this,y$1,Pe$1).call(this,()=>{const t=e.env||{};for(const[s,i]of Object.entries(t))v$1(this,y$1,ge$1).call(this,s,i);r=[r[0],"-c",PHP_INI_PATH,...r.slice(1)];for(const s of r)this[__private__dont__use].ccall("wasm_add_cli_arg",null,[STRING],[s]);return this[__private__dont__use].ccall("run_cli",null,[],[],{async:!0})}).then(t=>(t.exitCode.finally(a),t)).finally(()=>{u(this,k$2).needsRotating=!0})}async subProcess(r,e={}){const a=v$1(this,y$1,me$1).call(this,r[0],r.slice(1),{env:e.env,cwd:e.cwd??this.cwd()}),t=await createInvertedReadableStream();a.on("error",C=>{safeStreamError$1(t.controller,C)});const s=C=>{try{t.controller.enqueue(C)}catch{a.stderr.off("data",s)}};a.stderr.on("data",s);const i=await createInvertedReadableStream(),$=C=>{try{i.controller.enqueue(C)}catch{a.stdout.off("data",$)}};return a.stdout.on("data",$),a.on("exit",()=>{setTimeout(()=>{try{t.controller.close()}catch{}try{i.controller.close()}catch{}},0)}),new StreamedPHPResponse(new ReadableStream({start(C){C.close()}}),i.stream,t.stream,new Promise(C=>{a.on("exit",L=>{C(L)})}))}setSkipShebang(r){this[__private__dont__use].ccall("wasm_set_skip_shebang",null,[NUMBER],[r?1:0])}exit(r=0){this.dispatchEvent({type:"runtime.beforeExit"});try{this[__private__dont__use]._exit(r)}catch{}x(this,z,!1),x(this,G$1,null),this[__private__dont__use]&&(delete this[__private__dont__use].onMessage,delete this[__private__dont__use])}[Symbol.dispose](){this.exit(0)}}Q=new WeakMap,z=new WeakMap,G$1=new WeakMap,j$1=new WeakMap,J=new WeakMap,W=new WeakMap,K=new WeakMap,ne=new WeakMap,k$2=new WeakMap,y$1=new WeakSet,me$1=function(r,e=[],a={}){const t=Array.isArray(r)?r:e.length?[r,...e]:x$1(r),s=t[0]&&u(this,ne).get(F$2(t[0]));if(s)return s(t[0],t.slice(1),a);if(u(this,K))return u(this,K).call(this,r,e,a);const i=new Error(`popen(), proc_open() are unsupported on this PHP instance. Call php.setSpawnHandler()
			and provide a callback to handle spawning processes, or disable popen(), proc_open() via php.ini.`);throw i.code="SPAWN_UNSUPPORTED",i},Ee=function(r,e,a){const t={...r||{}};t.HTTPS=t.HTTPS||a===443?"on":"off";for(const s in e){let i="HTTP_";["content-type","content-length"].includes(s.toLowerCase())&&(i=""),t[`${i}${s.toUpperCase().replace(/-/g,"_")}`]=e[s]}return t},xe=function(r){this[__private__dont__use].ccall("wasm_set_request_uri",null,[STRING],[r]);let e="";r.includes("?")&&(e=r.substring(r.indexOf("?")+1)),this[__private__dont__use].ccall("wasm_set_query_string",null,[STRING],[e])},Se$1=function(r){this[__private__dont__use].ccall("wasm_set_request_host",null,[STRING],[r])},ke=function(r){this[__private__dont__use].ccall("wasm_set_request_port",null,[NUMBER],[r])},Fe=function(r,e){let a;try{a=parseInt(new URL(r).port,10)}catch{}return(!a||isNaN(a)||a===80)&&(a=e==="https"?443:80),a},Re$1=function(r){this[__private__dont__use].ccall("wasm_set_request_method",null,[STRING],[r])},be$1=function(r){r.cookie&&this[__private__dont__use].ccall("wasm_set_cookies",null,[STRING],[r.cookie]),r["content-type"]&&this[__private__dont__use].ccall("wasm_set_content_type",null,[STRING],[r["content-type"]]),r["content-length"]&&this[__private__dont__use].ccall("wasm_set_content_length",null,[NUMBER],[parseInt(r["content-length"],10)])},He=function(r){let e,a;typeof r=="string"?(T$1.warn("Passing a string as the request body is deprecated. Please use a Uint8Array instead. See https://github.com/WordPress/wordpress-playground/issues/997 for more details"),a=this[__private__dont__use].lengthBytesUTF8(r),e=a+1):(a=r.byteLength,e=r.byteLength);const t=this[__private__dont__use].malloc(e);if(!t)throw new Error("Could not allocate memory for the request body.");return typeof r=="string"?this[__private__dont__use].stringToUTF8(r,t,e+1):this[__private__dont__use].HEAPU8.set(r,t),this[__private__dont__use].ccall("wasm_set_request_body",null,[NUMBER],[t]),this[__private__dont__use].ccall("wasm_set_content_length",null,[NUMBER],[a]),t},ye$1=function(r){this[__private__dont__use].ccall("wasm_set_path_translated",null,[STRING],[r])},Te=function(r,e){this[__private__dont__use].ccall("wasm_add_SERVER_entry",null,[STRING,STRING],[r,e])},ge$1=function(r,e){this[__private__dont__use].ccall("wasm_add_ENV_entry",null,[STRING,STRING],[r,e])},Pe$1=async function(r){u(this,k$2).enabled&&u(this,k$2).needsRotating&&await this.rotateRuntime(),++u(this,k$2).requestsMade,u(this,k$2).requestsMade>=u(this,k$2).maxRequests&&(u(this,k$2).needsRotating=!0);const e=this[__private__dont__use],a=await createInvertedReadableStream();e.onHeaders=N=>{C||t||a.controller.enqueue(N.slice())};let t=!1;const s=()=>{t||(t=!0,a.controller.close())},i=await createInvertedReadableStream();e.onStdout=N=>{s(),!C&&i.controller.enqueue(N.slice())};const $=await createInvertedReadableStream();e.onStderr=N=>{C||$.controller.enqueue(N.slice())};let C=!1,L;const H=(async()=>{var N;try{return await Promise.race([r(),new Promise((Y,pe)=>{var de;L=fe=>{isExitCode(fe.error)||pe(fe.error)},(de=u(this,G$1))==null||de.addEventListener("error",L,{once:!0})})])}catch(Y){if(isExitCode(Y))return Y.status;safeStreamError$1(i.controller,Y),safeStreamError$1($.controller,Y),safeStreamError$1(a.controller,Y),C=!0;for(const pe in this)typeof this[pe]=="function"&&(this[pe]=()=>{throw new Error("PHP runtime has crashed – see the earlier error for details.")});throw this.functionsMaybeMissingFromAsyncify=getFunctionsMaybeMissingFromAsyncify(),Y}finally{C||(safeStreamClose$1(i.controller),safeStreamClose$1($.controller),s(),C=!0),(N=u(this,G$1))==null||N.removeEventListener("error",L)}})().then(N=>(N!==0&&this.dispatchEvent({type:"request.error",error:new Error(`PHP.run() failed with exit code ${N}.`),source:"php-wasm"}),N),N=>{const Y=N.source??"php-wasm";throw this.dispatchEvent({type:"request.error",error:N,source:Y}),N});return new StreamedPHPResponse(a.stream,i.stream,$.stream,H)};function normalizeHeaders(r){const e={};for(const a in r)e[a.toLowerCase()]=r[a];return e}function copyMEMFSNodes(r,e,a){if(getNodeType(r,a)!=="memfs"||!["memfs","missing"].includes(getNodeType(e,a)))return;const t=r.lookupPath(a,{follow:!1});if(r.isLink(t.node.mode)){const i=r.readlink(a);e.symlink(i,a);return}if(!r.isDir(t.node.mode)){e.writeFile(a,r.readFile(a));return}e.mkdirTree(a);const s=r.readdir(a).filter(i=>i!=="."&&i!=="..");for(const i of s)copyMEMFSNodes(r,e,g$1(a,i))}function snapshotMountPoint(r,e){try{const a=r.lookupPath(e,{follow:!1});return r.isLink(a.node.mode)?{kind:"symlink",target:r.readlink(e)}:r.isDir(a.node.mode)?{kind:"directory"}:{kind:"file"}}catch{return}}function restoreMountPointSnapshot(r,e,a){if(!(!a||getNodeType(r,e)!=="missing")){if(a.kind==="directory"){r.mkdirTree(e);return}r.mkdirTree(W$1(e)),a.kind==="symlink"?r.symlink(a.target,e):r.writeFile(e,new Uint8Array)}}function isMissingMountSourceError(r){return r.phpWasmMountSourceMissing===!0}function isMissingMountTargetPathError(r){return r.errno===44}async function createInvertedReadableStream(r={}){let e;const a=new Promise(i=>{e=i}),t=new ReadableStream({...r,start(i){if(e(i),r.start)return r.start(i)}}),s=await a;return{stream:t,controller:s}}function safeStreamError$1(r,e){try{r.error(e)}catch{}}function safeStreamClose$1(r){try{r.close()}catch{}}const getNodeType=(r,e)=>{try{return"contents"in r.lookupPath(e,{follow:!0}).node?"memfs":"not-memfs"}catch{return"missing"}};async function setPhpIniEntries(r,e,a=PHP_INI_PATH){const t=iniExports.parse(await r.readFileAsText(a));for(const[s,i]of Object.entries(e))i==null?delete t[s]:t[s]=i;await r.writeFile(a,iniExports.stringify(t))}class HttpCookieStore{constructor(){this.cookies={}}rememberCookiesFromResponseHeaders(e){if(e!=null&&e["set-cookie"])for(const a of e["set-cookie"])try{if(!a.includes("="))continue;const t=a.indexOf("="),s=a.substring(0,t),i=a.substring(t+1).split(";")[0];this.cookies[s]=i}catch(t){T$1.error(t)}}getCookieRequestHeader(){const e=[];for(const a in this.cookies)e.push(`${a}=${this.cookies[a]}`);return e.join("; ")}}class SinglePHPInstanceManager{constructor(e){if(this.isAcquired=!1,!e.php&&!e.phpFactory)throw new Error("SinglePHPInstanceManager requires either php or phpFactory");this.php=e.php,this.phpFactory=e.phpFactory}async getPrimaryPhp(){return this.php?this.php:(this.phpPromise||(this.phpPromise=this.phpFactory().then(e=>(this.php=e,this.phpPromise=void 0,e))),this.phpPromise)}async acquirePHPInstance(){if(this.isAcquired)throw new Error("The PHP instance already acquired. SinglePHPInstanceManager cannot spawn another PHP instance since, by definition, it only manages a single PHP instance.");const e=await this.getPrimaryPhp();return this.isAcquired=!0,{php:e,reap:()=>{this.isAcquired=!1}}}async[Symbol.asyncDispose](){this.php&&this.php.exit()}}class MaxPhpInstancesError extends Error{constructor(e){super(`Requested more concurrent PHP instances than the limit (${e}).`),this.name=this.constructor.name}}class PHPProcessManager{constructor(e){this.instances=[],this.idleInstances=[],this.maxPhpInstances=e?.maxPhpInstances??2,this.phpFactory=e?.phpFactory,this.semaphore=new v$2({concurrency:this.maxPhpInstances,timeout:e?.timeout||3e4})}async getPrimaryPhp(){if(this.instances.length>0)return this.instances[0];this.primaryPhpPromise||(this.primaryPhpPromise=this.spawnInstance(!0));try{return await this.primaryPhpPromise}finally{this.primaryPhpPromise=void 0}}async acquirePHPInstance(){let e;try{e=await this.semaphore.acquire()}catch(t){throw t instanceof E?new MaxPhpInstancesError(this.maxPhpInstances):t}const a=await this.getOrSpawnInstance();return{php:a,reap:()=>{this.idleInstances.push(a),e()}}}async getOrSpawnInstance(){return this.instances.length===0&&await this.getPrimaryPhp(),this.idleInstances.length===0&&await this.spawnInstance(!1),this.idleInstances.pop()}async spawnInstance(e){if(!this.phpFactory)throw new Error("phpFactory must be set before spawning instances.");const a=await this.phpFactory({isPrimary:e});return this.instances.push(a),this.idleInstances.push(a),a}async[Symbol.asyncDispose](){for(const e of this.instances)e.exit();this.instances=[],this.idleInstances=[]}}const SupportedPHPVersions=["8.5","8.4","8.3","8.2","8.1","8.0","7.4"],LatestSupportedPHPVersion=SupportedPHPVersions[0],LegacyPHPVersions=["5.2"];function isLegacyPHPVersion(r){return LegacyPHPVersions.includes(r)}const LEGACY_PHP_INI_PATH="/internal/shared/php.ini",LEGACY_PHP_INI_CONTENT=["auto_prepend_file=/internal/shared/auto_prepend_file.php","memory_limit=256M","ignore_repeated_errors = 1","error_reporting = E_ALL","display_errors = 1","html_errors = 1","display_startup_errors = On","log_errors = 1","always_populate_raw_post_data = -1","upload_max_filesize = 2000M","post_max_size = 2000M","allow_url_fopen = On","allow_url_include = Off","session.save_path = /home/web_user","implicit_flush = 1","output_buffering = 0","max_execution_time = 0","max_input_time = -1","disable_functions = ini_get_all","opcache.enable = 0","opcache.enable_cli = 0"].join(`
`);function createLegacyPhpIniPreRunStep(){return r=>{r.FS.mkdirTree("/internal/shared"),r.FS.writeFile(LEGACY_PHP_INI_PATH,LEGACY_PHP_INI_CONTENT)}}const DEFAULT_BASE_URL="http://example.com";function toRelativeUrl(r){return r.origin==="null"?r.toString():r.toString().substring(r.origin.length)}function removePathPrefix(r,e){return!e||!r.startsWith(e)?r:r.substring(e.length)}function ensurePathPrefix(r,e){return!e||r.startsWith(e)?r:e+r}async function encodeAsMultipart(r){const e=`----${Math.random().toString(36).slice(2)}`,a=`multipart/form-data; boundary=${e}`,t=new TextEncoder,s=[];for(const[L,H]of Object.entries(r))s.push(`--${e}\r
`),s.push(`Content-Disposition: form-data; name="${L}"`),H instanceof File&&s.push(`; filename="${H.name}"`),s.push(`\r
`),H instanceof File&&(s.push("Content-Type: application/octet-stream"),s.push(`\r
`)),s.push(`\r
`),H instanceof File?s.push(await fileToUint8Array(H)):s.push(H),s.push(`\r
`);s.push(`--${e}--\r
`);const i=s.reduce((L,H)=>L+H.length,0),$=new Uint8Array(i);let C=0;for(const L of s)$.set(typeof L=="string"?t.encode(L):L,C),C+=L.length;return{bytes:$,contentType:a}}function fileToUint8Array(r){return r.arrayBuffer().then(e=>new Uint8Array(e))}const _default="application/octet-stream",asx="video/x-ms-asf",atom="application/atom+xml",avi="video/x-msvideo",avif="image/avif",bin="application/octet-stream",bmp="image/x-ms-bmp",cco="application/x-cocoa",cjs="application/javascript",css="text/css",data="application/octet-stream",deb="application/octet-stream",der="application/x-x509-ca-cert",dmg="application/octet-stream",doc="application/msword",docx="application/vnd.openxmlformats-officedocument.wordprocessingml.document",eot="application/vnd.ms-fontobject",flv="video/x-flv",gif="image/gif",gz="application/gzip",hqx="application/mac-binhex40",htc="text/x-component",html="text/html",ico="image/x-icon",iso="application/octet-stream",jad="text/vnd.sun.j2me.app-descriptor",jar="application/java-archive",jardiff="application/x-java-archive-diff",jng="image/x-jng",jnlp="application/x-java-jnlp-file",jpg="image/jpeg",jpeg="image/jpeg",js="application/javascript",json="application/json",kml="application/vnd.google-earth.kml+xml",kmz="application/vnd.google-earth.kmz",m3u8="application/vnd.apple.mpegurl",m4a="audio/x-m4a",m4v="video/x-m4v",md="text/plain",mid="audio/midi",mjs="application/javascript",mml="text/mathml",mng="video/x-mng",mov="video/quicktime",mp3="audio/mpeg",mp4="video/mp4",mpeg="video/mpeg",msi="application/octet-stream",odg="application/vnd.oasis.opendocument.graphics",odp="application/vnd.oasis.opendocument.presentation",ods="application/vnd.oasis.opendocument.spreadsheet",odt="application/vnd.oasis.opendocument.text",ogg="audio/ogg",otf="font/otf",pdf="application/pdf",pl="application/x-perl",png="image/png",ppt="application/vnd.ms-powerpoint",pptx="application/vnd.openxmlformats-officedocument.presentationml.presentation",prc="application/x-pilot",ps="application/postscript",ra="audio/x-realaudio",rar="application/x-rar-compressed",rpm="application/x-redhat-package-manager",rss="application/rss+xml",rtf="application/rtf",run="application/x-makeself",sea="application/x-sea",sit="application/x-stuffit",svg="image/svg+xml",swf="application/x-shockwave-flash",tcl="application/x-tcl",tar="application/x-tar",tif="image/tiff",ts="video/mp2t",ttf="font/ttf",txt="text/plain",wasm="application/wasm",wbmp="image/vnd.wap.wbmp",webm="video/webm",webp="image/webp",wml="text/vnd.wap.wml",wmlc="application/vnd.wap.wmlc",wmv="video/x-ms-wmv",woff="font/woff",woff2="font/woff2",xhtml="application/xhtml+xml",xls="application/vnd.ms-excel",xlsx="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",xml="text/xml",xpi="application/x-xpinstall",xspf="application/xspf+xml",zip="application/zip",mimeTypes={_default,"3gpp":"video/3gpp","7z":"application/x-7z-compressed",asx,atom,avi,avif,bin,bmp,cco,cjs,css,data,deb,der,dmg,doc,docx,eot,flv,gif,gz,hqx,htc,html,ico,iso,jad,jar,jardiff,jng,jnlp,jpg,jpeg,js,json,kml,kmz,m3u8,m4a,m4v,md,mid,mjs,mml,mng,mov,mp3,mp4,mpeg,msi,odg,odp,ods,odt,ogg,otf,pdf,pl,png,ppt,pptx,prc,ps,ra,rar,rpm,rss,rtf,run,sea,sit,svg,swf,tcl,tar,tif,ts,ttf,txt,wasm,wbmp,webm,webp,wml,wmlc,wmv,woff,woff2,xhtml,xls,xlsx,xml,xpi,xspf,zip};var A,Z$1,ie$1,X$1,ee$1,I$1,te$1,V,oe$1,b$1,Me,we,Le$1,Ie$1,Ce$1;class PHPRequestHandler{constructor(e){_(this,b$1),_(this,A),_(this,Z$1),_(this,ie$1),_(this,X$1),_(this,ee$1),_(this,I$1),_(this,te$1),_(this,V),_(this,oe$1);const{documentRoot:a="/www/",absoluteUrl:t=typeof location=="object"?location.href:DEFAULT_BASE_URL,rewriteRules:s=[],pathAliases:i=[],getFileNotFoundAction:$=()=>({type:"404"})}=e,C=N=>{N.isDir(a)||N.mkdir(a),N.chdir(a),N.requestHandler=this};if(e.php)C(e.php),this.instanceManager=new SinglePHPInstanceManager({php:e.php});else if(e.phpFactory)this.instanceManager=new PHPProcessManager({phpFactory:async N=>{const Y=await e.phpFactory({...N,requestHandler:this});return C(Y),Y},maxPhpInstances:e.maxPhpInstances});else throw new Error("Either php or phpFactory must be provided in the configuration.");x(this,V,e.cookieStore===void 0?new HttpCookieStore:e.cookieStore),x(this,A,a);const L=new URL(t);x(this,ie$1,L.hostname),x(this,X$1,L.port?Number(L.port):L.protocol==="https:"?443:80),x(this,Z$1,(L.protocol||"").replace(":",""));const H=u(this,X$1)!==443&&u(this,X$1)!==80;x(this,ee$1,[u(this,ie$1),H?`:${u(this,X$1)}`:""].join("")),x(this,I$1,L.pathname.replace(/\/+$/,"")),x(this,te$1,[`${u(this,Z$1)}://`,u(this,ee$1),u(this,I$1)].join("")),this.rewriteRules=s,x(this,oe$1,i),this.getFileNotFoundAction=$}async getPrimaryPhp(){return await this.instanceManager.getPrimaryPhp()}pathToInternalUrl(e){return e.startsWith("/")||(e=`/${e}`),`${this.absoluteUrl}${e}`}internalUrlToPath(e){const a=new URL(e,"https://playground.internal");return a.pathname.startsWith(u(this,I$1))&&(a.pathname=a.pathname.slice(u(this,I$1).length)),toRelativeUrl(a)}get absoluteUrl(){return u(this,te$1)}get documentRoot(){return u(this,A)}async request(e){const a=await this.requestStreamed(e),t=await PHPResponse.fromStreamedResponse(a);return t.ok()&&t.exitCode!==0?new PHPResponse(500,t.headers,t.bytes,t.errors,t.exitCode):t}async requestStreamed(e){const a=looksLikeAbsoluteUrl(e.url),t=new URL(e.url.split("#")[0],a?void 0:DEFAULT_BASE_URL),s=v$1(this,b$1,Me).call(this,t),i=await this.getPrimaryPhp(),$=removePathPrefix(decodeURIComponent(s.pathname),u(this,I$1));let C=v$1(this,b$1,we).call(this,$);if(C===void 0)return StreamedPHPResponse.forHttpCode(404);if(i.isDir(C)){if(!$.endsWith("/"))return StreamedPHPResponse.fromPHPResponse(new PHPResponse(301,{location:[`${s.pathname}/`]},new Uint8Array(0)));for(const L of["index.php","index.html"]){const H=g$1(C,L);if(i.isFile(H)){C=H,s.pathname=g$1(s.pathname,L);break}}}if(!i.isFile(C)){let L=$;for(;L.startsWith("/")&&L!==W$1(L);){L=W$1(L);const H=v$1(this,b$1,we).call(this,L);if(H!==void 0&&i.isFile(H)&&isPHPFilePath(H)){C=H;break}}}if(!i.isFile(C)){const L=this.getFileNotFoundAction(s.pathname);switch(L.type){case"response":return StreamedPHPResponse.fromPHPResponse(L.response);case"internal-redirect":{const H=j$2(u(this,A),L.uri);if(H===void 0)return StreamedPHPResponse.forHttpCode(404);C=H;break}case"404":return StreamedPHPResponse.forHttpCode(404);default:throw new Error(`Unsupported file-not-found action type: '${L.type}'`)}}if(i.isFile(C)){if(isPHPFilePath(C))return await v$1(this,b$1,Ie$1).call(this,e,t,s,C);const L=F$2(C).toLowerCase();if(i.listFiles(W$1(C)).some(H=>H.toLowerCase()===L))return StreamedPHPResponse.fromPHPResponse(v$1(this,b$1,Le$1).call(this,i,C))}return StreamedPHPResponse.forHttpCode(404)}prepare_$_SERVER_superglobal(e,a,t){const s={REMOTE_ADDR:"127.0.0.1",DOCUMENT_ROOT:u(this,A),HTTPS:u(this,te$1).startsWith("https://")?"on":""};return s.REQUEST_URI=e.pathname+e.search,t.startsWith(u(this,A))&&(s.SCRIPT_NAME=t.substring(u(this,A).length),s.PHP_SELF=a.pathname,s.REQUEST_URI.startsWith(s.SCRIPT_NAME)&&(s.PATH_INFO=s.REQUEST_URI.substring(s.SCRIPT_NAME.length),s.PATH_INFO.includes("?")&&(s.PATH_INFO=s.PATH_INFO.substring(0,s.PATH_INFO.indexOf("?"))))),s.QUERY_STRING=a.search.substring(1),s}async[Symbol.asyncDispose](){await this.instanceManager[Symbol.asyncDispose]()}}A=new WeakMap,Z$1=new WeakMap,ie$1=new WeakMap,X$1=new WeakMap,ee$1=new WeakMap,I$1=new WeakMap,te$1=new WeakMap,V=new WeakMap,oe$1=new WeakMap,b$1=new WeakSet,Me=function(r){const e=removePathPrefix(decodeURIComponent(r.pathname),u(this,I$1)),a=applyRewriteRules(e,this.rewriteRules),t=new URL(g$1(u(this,I$1),a).replace(/^[^?#]*/,s=>s.replaceAll("%","%25")),r.toString());for(const[s,i]of r.searchParams.entries())t.searchParams.append(s,i);return t},we=function(r){for(const e of u(this,oe$1))if(r===e.urlPrefix||r.startsWith(e.urlPrefix+"/")){const a=r.slice(e.urlPrefix.length);return j$2(e.fsPath,a)}return j$2(u(this,A),r)},Le$1=function(r,e){const a=r.readFileAsBuffer(e);return new PHPResponse(200,{"content-length":[`${a.byteLength}`],"content-type":[inferMimeType(e)],"accept-ranges":["bytes"],"cache-control":["public, max-age=0"]},a)},Ie$1=async function(r,e,a,t){let s;try{s=await this.instanceManager.acquirePHPInstance()}catch($){return $ instanceof MaxPhpInstancesError?StreamedPHPResponse.forHttpCode(502):StreamedPHPResponse.forHttpCode(500)}let i;try{i=await v$1(this,b$1,Ce$1).call(this,s.php,r,e,a,t)}catch($){throw s.reap(),$}return i.finished.finally(()=>{s?.reap()}),i},Ce$1=async function(r,e,a,t,s){let i="GET";const $={host:u(this,ee$1),...normalizeHeaders(e.headers||{})};u(this,V)&&($.cookie=u(this,V).getCookieRequestHeader());let C=e.body;if(typeof C=="object"&&!(C instanceof Uint8Array)){i="POST";const{bytes:H,contentType:N}=await encodeAsMultipart(C);C=H,$["content-type"]=N}const L=await r.runStream({relativeUri:ensurePathPrefix(toRelativeUrl(new URL(t.toString())),u(this,I$1)),protocol:u(this,Z$1),method:e.method||i,$_SERVER:this.prepare_$_SERVER_superglobal(a,t,s),body:C,scriptPath:s,headers:$});if(u(this,V)){const H=await L.headers;u(this,V).rememberCookiesFromResponseHeaders(H)}return L};function inferMimeType(r){const e=r.split(".").pop();return mimeTypes[e]||mimeTypes._default}function applyRewriteRules(r,e){for(const a of e)if(new RegExp(a.match).test(r)){r=r.replace(a.match,a.replacement);break}return r}function isPHPFilePath(r){return r.toLowerCase().endsWith(".php")}function looksLikeAbsoluteUrl(r){try{return new URL(r),!0}catch{return!1}}const schema12={properties:{name:{type:"string"},version:{type:"string"},mode:{type:"string",const:"php-extension"},loadWithIniDirective:{$ref:"#/definitions/PHPExtensionLoadDirective",description:"The first directive of the generated startup `.ini` file. Defaults to `extension`; use `zend_extension` for Zend extensions like Xdebug. Use `false` to stage the `.so` without registering it in php.ini."},iniEntries:{type:"object",additionalProperties:{type:"string"},description:"Additional `key=value` lines for the generated startup `.ini` file."},env:{type:"object",additionalProperties:{type:"string"},description:"Environment variables added before the extension is loaded."},extensionDir:{type:"string",description:"VFS directory where PHP.wasm writes the extension `.so` file and its per-extension ini file. Defaults to `PHP_EXTENSIONS_DIR`."},artifacts:{type:"array",items:{type:"object",properties:{phpVersion:{type:"string",description:"PHP major/minor version, e.g. `8.4`."},sourcePath:{type:"string",description:"Relative to the manifest URL/base URL, or an absolute URL."},extraFiles:{$ref:"#/definitions/PHPExtensionManifestExtraFiles",description:"URL-backed files needed only by this artifact."}},required:["phpVersion","sourcePath"],additionalProperties:!1}},extraFiles:{$ref:"#/definitions/PHPExtensionManifestExtraFiles",description:"URL-backed files shared by every artifact in this manifest."}}},schema15={properties:{nodes:{items:{properties:{type:{enum:["file","directory"]}}}}}},func2=Object.prototype.hasOwnProperty,schema14={enum:["extension","zend_extension"]};function validate12(r,{instancePath:e="",parentData:a,parentDataProperty:t,rootData:s=r}={}){let i=null,$=0;const C=$;let L=!1;const H=$;if(typeof r!="string"){const Y={instancePath:e,schemaPath:"#/definitions/PHPExtensionIniDirective/type",keyword:"type",params:{type:"string"},message:"must be string"};i===null?i=[Y]:i.push(Y),$++}if(!(r==="extension"||r==="zend_extension")){const Y={instancePath:e,schemaPath:"#/definitions/PHPExtensionIniDirective/enum",keyword:"enum",params:{allowedValues:schema14.enum},message:"must be equal to one of the allowed values"};i===null?i=[Y]:i.push(Y),$++}var N=H===$;if(L=L||N,!L){const Y=$;if(typeof r!="boolean"){const de={instancePath:e,schemaPath:"#/anyOf/1/type",keyword:"type",params:{type:"boolean"},message:"must be boolean"};i===null?i=[de]:i.push(de),$++}if(r!==!1){const de={instancePath:e,schemaPath:"#/anyOf/1/const",keyword:"const",params:{allowedValue:!1},message:"must be equal to constant"};i===null?i=[de]:i.push(de),$++}var N=Y===$;L=L||N}if(L)$=C,i!==null&&(C?i.length=C:i=null);else{const Y={instancePath:e,schemaPath:"#/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};return i===null?i=[Y]:i.push(Y),$++,validate12.errors=i,!1}return validate12.errors=i,$===0}function validate11(r,{instancePath:e="",parentData:a,parentDataProperty:t,rootData:s=r}={}){let i=null,$=0;if($===0)if(r&&typeof r=="object"&&!Array.isArray(r)){let Oe;if(r.name===void 0&&(Oe="name")||r.artifacts===void 0&&(Oe="artifacts"))return validate11.errors=[{instancePath:e,schemaPath:"#/required",keyword:"required",params:{missingProperty:Oe},message:"must have required property '"+Oe+"'"}],!1;{const je=$;for(const qe in r)if(!func2.call(schema12.properties,qe))return validate11.errors=[{instancePath:e,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty:qe},message:"must NOT have additional properties"}],!1;if(je===$){if(r.name!==void 0){const qe=$;if(typeof r.name!="string")return validate11.errors=[{instancePath:e+"/name",schemaPath:"#/properties/name/type",keyword:"type",params:{type:"string"},message:"must be string"}],!1;var C=qe===$}else var C=!0;if(C){if(r.version!==void 0){const Qe=$;if(typeof r.version!="string")return validate11.errors=[{instancePath:e+"/version",schemaPath:"#/properties/version/type",keyword:"type",params:{type:"string"},message:"must be string"}],!1;var C=Qe===$}else var C=!0;if(C){if(r.mode!==void 0){let Je=r.mode;const tr=$;if(typeof Je!="string")return validate11.errors=[{instancePath:e+"/mode",schemaPath:"#/properties/mode/type",keyword:"type",params:{type:"string"},message:"must be string"}],!1;if(Je!=="php-extension")return validate11.errors=[{instancePath:e+"/mode",schemaPath:"#/properties/mode/const",keyword:"const",params:{allowedValue:"php-extension"},message:"must be equal to constant"}],!1;var C=tr===$}else var C=!0;if(C){if(r.loadWithIniDirective!==void 0){const tr=$;validate12(r.loadWithIniDirective,{instancePath:e+"/loadWithIniDirective",parentData:r,parentDataProperty:"loadWithIniDirective",rootData:s})||(i=i===null?validate12.errors:i.concat(validate12.errors),$=i.length);var C=tr===$}else var C=!0;if(C){if(r.iniEntries!==void 0){let Be=r.iniEntries;const Ge=$;if($===Ge)if(Be&&typeof Be=="object"&&!Array.isArray(Be))for(const ze in Be){const er=$;if(typeof Be[ze]!="string")return validate11.errors=[{instancePath:e+"/iniEntries/"+ze.replace(/~/g,"~0").replace(/\//g,"~1"),schemaPath:"#/properties/iniEntries/additionalProperties/type",keyword:"type",params:{type:"string"},message:"must be string"}],!1;var L=er===$;if(!L)break}else return validate11.errors=[{instancePath:e+"/iniEntries",schemaPath:"#/properties/iniEntries/type",keyword:"type",params:{type:"object"},message:"must be object"}],!1;var C=Ge===$}else var C=!0;if(C){if(r.env!==void 0){let Ge=r.env;const sr=$;if($===sr)if(Ge&&typeof Ge=="object"&&!Array.isArray(Ge))for(const er in Ge){const fr=$;if(typeof Ge[er]!="string")return validate11.errors=[{instancePath:e+"/env/"+er.replace(/~/g,"~0").replace(/\//g,"~1"),schemaPath:"#/properties/env/additionalProperties/type",keyword:"type",params:{type:"string"},message:"must be string"}],!1;var H=fr===$;if(!H)break}else return validate11.errors=[{instancePath:e+"/env",schemaPath:"#/properties/env/type",keyword:"type",params:{type:"object"},message:"must be object"}],!1;var C=sr===$}else var C=!0;if(C){if(r.extensionDir!==void 0){const sr=$;if(typeof r.extensionDir!="string")return validate11.errors=[{instancePath:e+"/extensionDir",schemaPath:"#/properties/extensionDir/type",keyword:"type",params:{type:"string"},message:"must be string"}],!1;var C=sr===$}else var C=!0;if(C){if(r.artifacts!==void 0){let ze=r.artifacts;const er=$;if($===er)if(Array.isArray(ze)){var N=!0;const ur=ze.length;for(let Ue=0;Ue<ur;Ue++){let Ve=ze[Ue];const mr=$;if($===mr)if(Ve&&typeof Ve=="object"&&!Array.isArray(Ve)){let Ye;if(Ve.phpVersion===void 0&&(Ye="phpVersion")||Ve.sourcePath===void 0&&(Ye="sourcePath"))return validate11.errors=[{instancePath:e+"/artifacts/"+Ue,schemaPath:"#/properties/artifacts/items/required",keyword:"required",params:{missingProperty:Ye},message:"must have required property '"+Ye+"'"}],!1;{const Ze=$;for(const or in Ve)if(!(or==="phpVersion"||or==="sourcePath"||or==="extraFiles"))return validate11.errors=[{instancePath:e+"/artifacts/"+Ue,schemaPath:"#/properties/artifacts/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty:or},message:"must NOT have additional properties"}],!1;if(Ze===$){if(Ve.phpVersion!==void 0){const or=$;if(typeof Ve.phpVersion!="string")return validate11.errors=[{instancePath:e+"/artifacts/"+Ue+"/phpVersion",schemaPath:"#/properties/artifacts/items/properties/phpVersion/type",keyword:"type",params:{type:"string"},message:"must be string"}],!1;var Y=or===$}else var Y=!0;if(Y){if(Ve.sourcePath!==void 0){const ar=$;if(typeof Ve.sourcePath!="string")return validate11.errors=[{instancePath:e+"/artifacts/"+Ue+"/sourcePath",schemaPath:"#/properties/artifacts/items/properties/sourcePath/type",keyword:"type",params:{type:"string"},message:"must be string"}],!1;var Y=ar===$}else var Y=!0;if(Y)if(Ve.extraFiles!==void 0){let ar=Ve.extraFiles;const cr=$;if($===$)if(ar&&typeof ar=="object"&&!Array.isArray(ar)){const ir=$;for(const Xe in ar)if(!(Xe==="vfsRoot"||Xe==="nodes"))return validate11.errors=[{instancePath:e+"/artifacts/"+Ue+"/extraFiles",schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/additionalProperties",keyword:"additionalProperties",params:{additionalProperty:Xe},message:"must NOT have additional properties"}],!1;if(ir===$){if(ar.vfsRoot!==void 0){const Xe=$;if(typeof ar.vfsRoot!="string")return validate11.errors=[{instancePath:e+"/artifacts/"+Ue+"/extraFiles/vfsRoot",schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/properties/vfsRoot/type",keyword:"type",params:{type:"string"},message:"must be string"}],!1;var fe=Xe===$}else var fe=!0;if(fe)if(ar.nodes!==void 0){let Xe=ar.nodes;const dr=$;if($===dr)if(Array.isArray(Xe)){var pe=!0;const vr=Xe.length;for(let nr=0;nr<vr;nr++){let rr=Xe[nr];const $r=$;if($===$r)if(rr&&typeof rr=="object"&&!Array.isArray(rr)){let hr;if(rr.vfsPath===void 0&&(hr="vfsPath"))return validate11.errors=[{instancePath:e+"/artifacts/"+Ue+"/extraFiles/nodes/"+nr,schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/required",keyword:"required",params:{missingProperty:hr},message:"must have required property '"+hr+"'"}],!1;{const yr=$;for(const lr in rr)if(!(lr==="vfsPath"||lr==="type"||lr==="sourcePath"))return validate11.errors=[{instancePath:e+"/artifacts/"+Ue+"/extraFiles/nodes/"+nr,schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty:lr},message:"must NOT have additional properties"}],!1;if(yr===$){if(rr.vfsPath!==void 0){const lr=$;if(typeof rr.vfsPath!="string")return validate11.errors=[{instancePath:e+"/artifacts/"+Ue+"/extraFiles/nodes/"+nr+"/vfsPath",schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/properties/vfsPath/type",keyword:"type",params:{type:"string"},message:"must be string"}],!1;var de=lr===$}else var de=!0;if(de){if(rr.type!==void 0){let pr=rr.type;const Er=$;if(typeof pr!="string")return validate11.errors=[{instancePath:e+"/artifacts/"+Ue+"/extraFiles/nodes/"+nr+"/type",schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/properties/type/type",keyword:"type",params:{type:"string"},message:"must be string"}],!1;if(!(pr==="file"||pr==="directory"))return validate11.errors=[{instancePath:e+"/artifacts/"+Ue+"/extraFiles/nodes/"+nr+"/type",schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/properties/type/enum",keyword:"enum",params:{allowedValues:schema15.properties.nodes.items.properties.type.enum},message:"must be equal to one of the allowed values"}],!1;var de=Er===$}else var de=!0;if(de)if(rr.sourcePath!==void 0){const pr=$;if(typeof rr.sourcePath!="string")return validate11.errors=[{instancePath:e+"/artifacts/"+Ue+"/extraFiles/nodes/"+nr+"/sourcePath",schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/properties/sourcePath/type",keyword:"type",params:{type:"string"},message:"must be string"}],!1;var de=pr===$}else var de=!0}}}}else return validate11.errors=[{instancePath:e+"/artifacts/"+Ue+"/extraFiles/nodes/"+nr,schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/type",keyword:"type",params:{type:"object"},message:"must be object"}],!1;var pe=$r===$;if(!pe)break}}else return validate11.errors=[{instancePath:e+"/artifacts/"+Ue+"/extraFiles/nodes",schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/type",keyword:"type",params:{type:"array"},message:"must be array"}],!1;var fe=dr===$}else var fe=!0}}else return validate11.errors=[{instancePath:e+"/artifacts/"+Ue+"/extraFiles",schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/type",keyword:"type",params:{type:"object"},message:"must be object"}],!1;var Y=cr===$}else var Y=!0}}}}else return validate11.errors=[{instancePath:e+"/artifacts/"+Ue,schemaPath:"#/properties/artifacts/items/type",keyword:"type",params:{type:"object"},message:"must be object"}],!1;var N=mr===$;if(!N)break}}else return validate11.errors=[{instancePath:e+"/artifacts",schemaPath:"#/properties/artifacts/type",keyword:"type",params:{type:"array"},message:"must be array"}],!1;var C=er===$}else var C=!0;if(C)if(r.extraFiles!==void 0){let ze=r.extraFiles;const er=$;if($===$)if(ze&&typeof ze=="object"&&!Array.isArray(ze)){const ur=$;for(const Ue in ze)if(!(Ue==="vfsRoot"||Ue==="nodes"))return validate11.errors=[{instancePath:e+"/extraFiles",schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/additionalProperties",keyword:"additionalProperties",params:{additionalProperty:Ue},message:"must NOT have additional properties"}],!1;if(ur===$){if(ze.vfsRoot!==void 0){const Ue=$;if(typeof ze.vfsRoot!="string")return validate11.errors=[{instancePath:e+"/extraFiles/vfsRoot",schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/properties/vfsRoot/type",keyword:"type",params:{type:"string"},message:"must be string"}],!1;var Ae=Ue===$}else var Ae=!0;if(Ae)if(ze.nodes!==void 0){let Ue=ze.nodes;const Ve=$;if($===Ve)if(Array.isArray(Ue)){var Ne=!0;const gr=Ue.length;for(let Ye=0;Ye<gr;Ye++){let Ze=Ue[Ye];const or=$;if($===or)if(Ze&&typeof Ze=="object"&&!Array.isArray(Ze)){let cr;if(Ze.vfsPath===void 0&&(cr="vfsPath"))return validate11.errors=[{instancePath:e+"/extraFiles/nodes/"+Ye,schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/required",keyword:"required",params:{missingProperty:cr},message:"must have required property '"+cr+"'"}],!1;{const br=$;for(const ir in Ze)if(!(ir==="vfsPath"||ir==="type"||ir==="sourcePath"))return validate11.errors=[{instancePath:e+"/extraFiles/nodes/"+Ye,schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty:ir},message:"must NOT have additional properties"}],!1;if(br===$){if(Ze.vfsPath!==void 0){const ir=$;if(typeof Ze.vfsPath!="string")return validate11.errors=[{instancePath:e+"/extraFiles/nodes/"+Ye+"/vfsPath",schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/properties/vfsPath/type",keyword:"type",params:{type:"string"},message:"must be string"}],!1;var $e=ir===$}else var $e=!0;if($e){if(Ze.type!==void 0){let Xe=Ze.type;const dr=$;if(typeof Xe!="string")return validate11.errors=[{instancePath:e+"/extraFiles/nodes/"+Ye+"/type",schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/properties/type/type",keyword:"type",params:{type:"string"},message:"must be string"}],!1;if(!(Xe==="file"||Xe==="directory"))return validate11.errors=[{instancePath:e+"/extraFiles/nodes/"+Ye+"/type",schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/properties/type/enum",keyword:"enum",params:{allowedValues:schema15.properties.nodes.items.properties.type.enum},message:"must be equal to one of the allowed values"}],!1;var $e=dr===$}else var $e=!0;if($e)if(Ze.sourcePath!==void 0){const Xe=$;if(typeof Ze.sourcePath!="string")return validate11.errors=[{instancePath:e+"/extraFiles/nodes/"+Ye+"/sourcePath",schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/properties/sourcePath/type",keyword:"type",params:{type:"string"},message:"must be string"}],!1;var $e=Xe===$}else var $e=!0}}}}else return validate11.errors=[{instancePath:e+"/extraFiles/nodes/"+Ye,schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/items/type",keyword:"type",params:{type:"object"},message:"must be object"}],!1;var Ne=or===$;if(!Ne)break}}else return validate11.errors=[{instancePath:e+"/extraFiles/nodes",schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/properties/nodes/type",keyword:"type",params:{type:"array"},message:"must be array"}],!1;var Ae=Ve===$}else var Ae=!0}}else return validate11.errors=[{instancePath:e+"/extraFiles",schemaPath:"#/definitions/PHPExtensionManifestExtraFiles/type",keyword:"type",params:{type:"object"},message:"must be object"}],!1;var C=er===$}else var C=!0}}}}}}}}}}else return validate11.errors=[{instancePath:e,schemaPath:"#/type",keyword:"type",params:{type:"object"},message:"must be object"}],!1;return validate11.errors=i,$===0}function validate10(r,{instancePath:e="",parentData:a,parentDataProperty:t,rootData:s=r}={}){let i=null,$=0;return validate11(r,{instancePath:e,parentData:a,parentDataProperty:t,rootData:s})||(i=i===null?validate11.errors:i.concat(validate11.errors),$=i.length),validate10.errors=i,$===0}const PHP_EXTENSIONS_DIR="/internal/shared/extensions",MAX_EXTENSION_SIDECAR_FILE_REQUESTS=5;async function resolvePHPExtension(r){const e=r.fetch??globalThis.fetch,a=r.source;let t=r.name,s;const i={},$=[];let C,L,H,N;if(a.format==="so"){if(t||(t=a.name),!t)throw new Error("name is required when loading an extension from direct bytes.");s=toUint8Array(a.bytes)}else if(a.format==="url"){let Ae;try{Ae=new URL(String(a.url))}catch{throw new Error(`source.url must be an absolute URL when loading a PHP extension from a direct URL. Received: ${String(a.url)}`)}if(t||(t=a.name),!t&&Ae.pathname.endsWith(".so")&&(t=F$2(Ae.pathname).slice(0,-3)),!t)throw new Error("name is required when loading an extension from a direct URL.");s=await fetchBytes(e,Ae)}else{let Ae,Oe;if("manifest"in a?(Ae=a.manifest,a.baseUrl&&(Oe=new URL(String(a.baseUrl)))):(Oe=new URL(String(a.manifestUrl)),Ae=await(await e(Oe)).json()),!validate10(Ae))throw new Error(`Invalid PHP extension manifest: ${JSON.stringify(validate10.errors)}`);const je=Ae;if(!Oe)throw new Error("Manifest artifacts require a manifest URL or baseUrl so relative files can be resolved.");const qe=je.artifacts.find(Be=>Be.phpVersion===r.phpVersion);if(!qe)throw new Error(`No extension artifact found for PHP ${r.phpVersion}.`);t??(t=je.name),C=je.loadWithIniDirective,L=je.iniEntries,H=je.env,N=je.extensionDir;const Qe=new v$2({concurrency:MAX_EXTENSION_SIDECAR_FILE_REQUESTS}),Je=[];for(const Be of[je.extraFiles,qe.extraFiles])for(const Ge of Be?.nodes??[]){const sr=g$1(Be.vfsRoot??"",Ge.vfsPath);if(Ge.type==="directory"){$.push(sr);continue}if(!Ge.sourcePath)continue;const ze=new URL(Ge.sourcePath,Oe);Je.push(Qe.run(()=>fetchBytes(e,ze)).then(er=>{i[sr]=er}))}const[tr]=await Promise.all([fetchBytes(e,new URL(qe.sourcePath,Oe)),...Je]);s=tr}const Y=c(r.extensionDir??N??PHP_EXTENSIONS_DIR);r.extraFiles&&(Object.assign(i,r.extraFiles.files),$.push(...r.extraFiles.directories??[]));const pe=r.loadWithIniDirective??C??"extension",de={...L,...r.iniEntries},fe=g$1(Y,`${t}.so`),Ne=createPHPExtensionIniFile({directive:pe,extensionDir:Y,name:t,soPath:fe,iniEntries:de}),$e={...H,...r.env};return{soPath:fe,soBytes:s,...Ne,extraFiles:{files:i,directories:$},env:Object.keys($e).length?$e:void 0,extensionDir:Y}}function withResolvedPHPExtensions(r,e){var a;if(!e.length)return r;const t={...r.ENV};for(const i of e){if(Object.assign(t,i.env),!i.iniPath)continue;const $=((a=t.PHP_INI_SCAN_DIR)==null?void 0:a.split(":"))??[];$.includes(i.extensionDir)||($.push(i.extensionDir),t.PHP_INI_SCAN_DIR=$.join(":"))}const s=r.preRun??[];return{...r,ENV:t,preRun:[...s,i=>{for(const $ of e)installPHPExtensionFilesSync(i.FS,$)}]}}function installPHPExtensionFilesSync(r,e){let a;if("soPath"in e)a=e;else{const t=e.extensionDir??PHP_EXTENSIONS_DIR,s=e.loadWithIniDirective??"extension",i=g$1(t,`${e.name}.so`),$=createPHPExtensionIniFile({directive:s,extensionDir:t,name:e.name,soPath:i,iniEntries:e.iniEntries});a={soPath:i,soBytes:toUint8Array(e.soBytes),...$,extraFiles:e.extraFiles,env:e.env,extensionDir:t}}if(mkdirIfMissing(r,a.extensionDir),r.writeFile(a.soPath,a.soBytes),a.iniPath&&a.iniContent!==void 0&&r.writeFile(a.iniPath,a.iniContent),a.extraFiles){const{directories:t=[],files:s}=a.extraFiles;for(const i of t)mkdirIfMissing(r,i);for(const[i,$]of Object.entries(s))mkdirIfMissing(r,W$1(i)),r.writeFile(i,$)}return a}function createPHPExtensionIniFile(r){if(r.directive===!1)return{};const e=[`${r.directive}=${r.soPath}`,...Object.entries(r.iniEntries??{}).map(([a,t])=>`${a}=${t}`)];return{iniPath:g$1(r.extensionDir,`${r.name}.ini`),iniContent:e.join(`
`)}}function mkdirIfMissing(r,e){FSHelpers.fileExists(r,e)||r.mkdirTree(e)}async function fetchBytes(r,e){const a=await r(e);if(!a.ok)throw new Error(`Failed to fetch ${String(e)}: ${a.status}`);return new Uint8Array(await a.arrayBuffer())}function toUint8Array(r){return r instanceof Uint8Array?r:new Uint8Array(r)}const proxyMarker=Symbol("Comlink.proxy"),createEndpoint=Symbol("Comlink.endpoint"),releaseProxy=Symbol("Comlink.releaseProxy"),finalizer=Symbol("Comlink.finalizer"),throwMarker=Symbol("Comlink.thrown");const WireValueType={RAW:"RAW",HANDLER:"HANDLER"},MessageType={GET:"GET",SET:"SET",APPLY:"APPLY",CONSTRUCT:"CONSTRUCT",ENDPOINT:"ENDPOINT",RELEASE:"RELEASE"},isObject=r=>typeof r=="object"&&r!==null||typeof r=="function",proxyTransferHandler={canHandle:r=>isObject(r)&&r[proxyMarker],serialize(r){const{port1:e,port2:a}=new MessageChannel;return expose(r,e),[a,[a]]},deserialize(r){return r.start(),wrap(r)}},throwTransferHandler$1={canHandle:r=>isObject(r)&&throwMarker in r,serialize({value:r}){let e;return r instanceof Error?e={isError:!0,value:{message:r.message,name:r.name,stack:r.stack}}:e={isError:!1,value:r},[e,[]]},deserialize(r){throw r.isError?Object.assign(new Error(r.value.message),r.value):r.value}},transferHandlers=new Map([["proxy",proxyTransferHandler],["throw",throwTransferHandler$1]]);function isAllowedOrigin(r,e){for(const a of r)if(e===a||a==="*"||a instanceof RegExp&&a.test(e))return!0;return!1}function expose(r,e=globalThis,a=["*"],t){e.addEventListener("message",function s(i){if(!i||!i.data)return;if(!isAllowedOrigin(a,i.origin)){console.warn(`Invalid origin '${i.origin}' for comlink proxy`);return}const{id:$,type:C,path:L}={path:[],...i.data},H=(i.data.argumentList||[]).map(fromWireValue);let N;try{const Y=L.slice(0,-1).reduce((de,fe)=>de[fe],r),pe=L.reduce((de,fe)=>de[fe],r);switch(C){case MessageType.GET:N=pe;break;case MessageType.SET:Y[L.slice(-1)[0]]=fromWireValue(i.data.value),N=!0;break;case MessageType.APPLY:N=pe.apply(Y,H);break;case MessageType.CONSTRUCT:{const de=new pe(...H);N=proxy(de)}break;case MessageType.ENDPOINT:{const{port1:de,port2:fe}=new MessageChannel;expose(r,fe),N=transfer(de,[de])}break;case MessageType.RELEASE:N=void 0;break;default:return}}catch(Y){N={value:Y,[throwMarker]:0}}Promise.resolve(N).catch(Y=>({value:Y,[throwMarker]:0})).then(Y=>{const[pe,de]=toWireValue(Y);e.postMessage({...pe,id:$},de),C===MessageType.RELEASE&&(e.removeEventListener("message",s),closeEndPoint(e),finalizer in r&&typeof r[finalizer]=="function"&&r[finalizer]())}).catch(()=>{const[Y,pe]=toWireValue({value:new TypeError("Unserializable return value"),[throwMarker]:0});e.postMessage({...Y,id:$},pe)}).finally(()=>{})}),e.start&&e.start()}function isMessagePort(r){return r.constructor.name==="MessagePort"}function closeEndPoint(r){isMessagePort(r)&&r.close()}function wrap(r,e){const a=new Map;return r.addEventListener("message",function(t){const{data:s}=t;if(!s||!s.id)return;const i=a.get(s.id);if(i)try{i(s)}finally{a.delete(s.id)}}),createProxy(r,a,[],e)}function throwIfProxyReleased(r){if(r)throw new Error("Proxy has been released and is not useable")}function releaseEndpoint(r){return requestResponseMessage(r,new Map,{type:MessageType.RELEASE}).then(()=>{closeEndPoint(r)})}const proxyCounter=new WeakMap,proxyFinalizers="FinalizationRegistry"in globalThis&&new FinalizationRegistry(r=>{const e=(proxyCounter.get(r)||0)-1;proxyCounter.set(r,e),e===0&&releaseEndpoint(r)});function registerProxy(r,e){const a=(proxyCounter.get(e)||0)+1;proxyCounter.set(e,a),proxyFinalizers&&proxyFinalizers.register(r,e,r)}function unregisterProxy(r){proxyFinalizers&&proxyFinalizers.unregister(r)}function createProxy(r,e,a=[],t=function(){}){let s=!1;const i=new Proxy(t,{get($,C){if(throwIfProxyReleased(s),C===releaseProxy)return()=>{unregisterProxy(i),releaseEndpoint(r),e.clear(),s=!0};if(C==="then"){if(a.length===0)return{then:()=>i};const L=requestResponseMessage(r,e,{type:MessageType.GET,path:a.map(H=>H.toString())}).then(fromWireValue);return L.then.bind(L)}return createProxy(r,e,[...a,C])},set($,C,L){throwIfProxyReleased(s);const[H,N]=toWireValue(L);return requestResponseMessage(r,e,{type:MessageType.SET,path:[...a,C].map(Y=>Y.toString()),value:H},N).then(fromWireValue)},apply($,C,L){throwIfProxyReleased(s);const H=a[a.length-1];if(H===createEndpoint)return requestResponseMessage(r,e,{type:MessageType.ENDPOINT}).then(fromWireValue);if(H==="bind")return createProxy(r,e,a.slice(0,-1));const[N,Y]=processArguments(L);return requestResponseMessage(r,e,{type:MessageType.APPLY,path:a.map(pe=>pe.toString()),argumentList:N},Y).then(fromWireValue)},construct($,C){throwIfProxyReleased(s);const[L,H]=processArguments(C);return requestResponseMessage(r,e,{type:MessageType.CONSTRUCT,path:a.map(N=>N.toString()),argumentList:L},H).then(fromWireValue)}});return registerProxy(i,r),i}function myFlat(r){return Array.prototype.concat.apply([],r)}function processArguments(r){const e=r.map(toWireValue);return[e.map(a=>a[0]),myFlat(e.map(a=>a[1]))]}const transferCache=new WeakMap;function transfer(r,e){return transferCache.set(r,e),r}function proxy(r){return Object.assign(r,{[proxyMarker]:!0})}function toWireValue(r){for(const[e,a]of transferHandlers)if(a.canHandle(r)){const[t,s]=a.serialize(r);return[{type:WireValueType.HANDLER,name:e,value:t},s]}return[{type:WireValueType.RAW,value:r},transferCache.get(r)||[]]}function fromWireValue(r){switch(r.type){case WireValueType.HANDLER:return transferHandlers.get(r.name).deserialize(r.value);case WireValueType.RAW:return r.value}}function requestResponseMessage(r,e,a,t){return new Promise(s=>{const i=generateUUID();e.set(i,s),r.start&&r.start(),r.postMessage({id:i,...a},t)})}function generateUUID(){return new Array(4).fill(0).map(()=>Math.floor(Math.random()*Number.MAX_SAFE_INTEGER).toString(16)).join("-")}const list=[Error,EvalError,RangeError,ReferenceError,SyntaxError,TypeError,URIError,AggregateError,globalThis.DOMException,globalThis.AssertionError,globalThis.SystemError].filter(Boolean).map(r=>[r.name,r]),errorConstructors=new Map(list);class NonError extends Error{constructor(e){super(NonError._prepareSuperMessage(e)),this.name="NonError"}static _prepareSuperMessage(e){try{return JSON.stringify(e)}catch{return String(e)}}}const errorProperties=[{property:"name",enumerable:!1},{property:"message",enumerable:!1},{property:"stack",enumerable:!1},{property:"code",enumerable:!0},{property:"cause",enumerable:!1},{property:"errors",enumerable:!1}],toJsonWasCalled=new WeakSet,toJSON=r=>{toJsonWasCalled.add(r);const e=r.toJSON();return toJsonWasCalled.delete(r),e},newError=r=>{const e=errorConstructors.get(r)??Error;return e===AggregateError?new e([]):new e},destroyCircular=({from:r,seen:e,to:a,forceEnumerable:t,maxDepth:s,depth:i,useToJSON:$,serialize:C})=>{if(a||(Array.isArray(r)?a=[]:!C&&isErrorLike(r)?a=newError(r.name):a={}),e.push(r),i>=s)return a;if($&&typeof r.toJSON=="function"&&!toJsonWasCalled.has(r))return toJSON(r);const L=H=>destroyCircular({from:H,seen:[...e],forceEnumerable:t,maxDepth:s,depth:i,useToJSON:$,serialize:C});for(const[H,N]of Object.entries(r)){if(N&&N instanceof Uint8Array&&N.constructor.name==="Buffer"){a[H]="[object Buffer]";continue}if(N!==null&&typeof N=="object"&&typeof N.pipe=="function"){a[H]="[object Stream]";continue}if(typeof N!="function"){if(!N||typeof N!="object"){try{a[H]=N}catch{}continue}if(!e.includes(r[H])){i++,a[H]=L(r[H]);continue}a[H]="[Circular]"}}if(C||a instanceof Error)for(const{property:H,enumerable:N}of errorProperties)r[H]!==void 0&&r[H]!==null&&Object.defineProperty(a,H,{value:isErrorLike(r[H])||Array.isArray(r[H])?L(r[H]):r[H],enumerable:t?!0:N,configurable:!0,writable:!0});return a};function serializeError(r,e={}){const{maxDepth:a=Number.POSITIVE_INFINITY,useToJSON:t=!0}=e;return typeof r=="object"&&r!==null?destroyCircular({from:r,seen:[],forceEnumerable:!0,maxDepth:a,depth:0,useToJSON:t,serialize:!0}):typeof r=="function"?`[Function: ${r.name||"anonymous"}]`:r}function deserializeError(r,e={}){const{maxDepth:a=Number.POSITIVE_INFINITY}=e;return r instanceof Error?r:isMinimumViableSerializedError(r)?destroyCircular({from:r,seen:[],to:newError(r.name),maxDepth:a,depth:0,serialize:!1}):new NonError(r)}function isErrorLike(r){return!!r&&typeof r=="object"&&typeof r.name=="string"&&typeof r.message=="string"&&typeof r.stack=="string"}function isMinimumViableSerializedError(r){return!!r&&typeof r=="object"&&typeof r.message=="string"&&!Array.isArray(r)}const throwTransferHandler=transferHandlers.get("throw"),throwTransferHandlerCustom={canHandle:throwTransferHandler.canHandle,serialize:({value:r})=>{let e;return r instanceof Error?(e={isError:!0,value:serializeError(r)},e.value.originalErrorClassName=r.constructor.name):e={isError:!1,value:r},[e,[]]},deserialize:r=>{if(r.isError){const e=deserializeError(r.value),a=new Error("Comlink method call failed");let t=e;for(;t.cause;)t=t.cause;throw t.cause=a,e}throw r.value}};transferHandlers.set("throw",throwTransferHandlerCustom);BigInt(Number.MAX_SAFE_INTEGER);async function m$1(r,e){let a;return["GET","HEAD"].includes(r.method)?a=void 0:"body"in e?a=e.body:!r.bodyUsed&&r.body?a=r.body:a=await r.arrayBuffer(),new Request(e.url||r.url,{signal:r.signal,body:a,method:r.method,headers:r.headers,referrer:r.referrer,referrerPolicy:r.referrerPolicy,mode:r.mode==="navigate"?"same-origin":r.mode,credentials:r.credentials,cache:r.cache,redirect:r.redirect,integrity:r.integrity,...a instanceof ReadableStream&&{duplex:"half"},...e})}let h;async function P$1(){if(h!==void 0)return h;try{const r=new ReadableStream({start(e){e.close()}});await fetch("data:,",{method:"POST",body:r,duplex:"half"}),h=!0}catch{h=!1}return h}class v extends Error{constructor(e,a,t){super(`Could not fetch ${e} – your network appears to be blocking this request (HTTP ${a}). This often happens on school, university, or corporate networks. Try switching to a different network or using a VPN.`),this.name="FirewallInterferenceError",this.url=e,this.status=a,this.statusText=t}}const O="X-Playground-Cors-Proxy",S$1=new Map([["api.anthropic.com",{"anthropic-dangerous-direct-browser-access":"true"}],["api.openai.com",{}],["generativelanguage.googleapis.com",{}]]);async function F$1(r,e,a,t){var s;let i=typeof r=="string"?new Request(r,e):r,$=new URL(i.url);if(D$1($))return $.protocol==="http:"&&i.body&&(i=await m$1(i,{body:await B$1(i),keepalive:i.keepalive})),await fetch(i);if(k$1($))return i=await q(i,$),await fetch(i);if($.protocol==="http:"){$.protocol="https:";const L=$.toString();i=await m$1(i,{url:L}),$=new URL(L)}if(!a)return await fetch(i);const C=i.clone();try{return await fetch(i)}catch{const L=new Headers(i.headers),H=((s=L.get("x-cors-proxy-allowed-request-headers"))==null?void 0:s.split(","))||[],N=H.includes("authorization")||H.includes("cookie"),Y=L.get("content-type");Y&&Y.toLowerCase().includes("multipart/form-data")&&(L.set("x-cors-proxy-content-type",Y),L.set("content-type","application/octet-stream"));let pe=null;const de=i.method.toUpperCase();de!=="GET"&&de!=="HEAD"&&(await P$1()?pe=C.body:pe=await C.arrayBuffer()),pe instanceof ReadableStream&&new URL(a,import.meta.url).protocol==="http:"&&(pe=await new Response(pe).arrayBuffer());const fe=await m$1(i,{url:`${a}${i.url}`,headers:L,body:pe,...N&&{credentials:"include"}}),Ne=await fetch(fe);if(!Ne.headers.has(O))throw new v(i.url,Ne.status,Ne.statusText);return Ne}}async function B$1(r){const{signal:e}=r,a=()=>e.reason??new DOMException("The request was aborted.","AbortError");if(e.aborted)throw a();const t=r.body.getReader(),s=()=>{t.cancel(e.reason).catch(()=>{})};e.addEventListener("abort",s,{once:!0});const i=[];let $=0;try{for(;;){const{value:H,done:N}=await t.read();if(N)break;i.push(H.slice()),$+=H.byteLength}}finally{e.removeEventListener("abort",s)}if(e.aborted)throw a();const C=new Uint8Array($);let L=0;for(const H of i)C.set(H,L),L+=H.byteLength;return C.buffer}function D$1(r){return r.hostname==="localhost"||r.hostname.endsWith(".localhost")||r.hostname==="127.0.0.1"||r.hostname==="[::1]"||r.hostname==="::1"}function k$1(r){return r.protocol==="https:"&&S$1.has(r.hostname)}async function q(r,e){const a=S$1.get(e.hostname);if(!a)return r;const t=new Headers(r.headers);for(const[s,i]of Object.entries(a))t.has(s)||t.set(s,i);return await m$1(r,{headers:t})}function R(r=fetch){const e={};return async function(a,t){if(!e[a]){e[a]={responsePromise:r(a,t),async nextResponse(){const i=await e[a].responsePromise,[$,C]=e[a].unlockedBodyStream.tee();return e[a].unlockedBodyStream=$,new Response(C,{status:i.status,statusText:i.statusText,headers:i.headers})}};const s=await e[a].responsePromise;e[a].unlockedBodyStream=s.body}return e[a].nextResponse()}}async function getPHPLoaderModule(){throw new Error("Versión de PHP no incluida en la demo")}async function getIntlExtensionPath(){throw new Error("La extensión intl no está incluida en la demo")}async function jspi(){return!1}var vacio="",vacio$1=Object.freeze({__proto__:null,default:vacio,getIntlExtensionPath,getPHPLoaderModule,jspi});new v$2({concurrency:15});async function tt(){const r=rt();let e;for(const a of r)try{return await import(a)}catch(t){e=t}throw new Error("PHP next assets are missing. Run `npm run sync:php-next` before using PHP next locally.",{cause:e})}function rt(){var r,e;const a=((r=globalThis.location)==null?void 0:r.origin)||"",t=(((e=globalThis.location)==null?void 0:e.pathname)||"/").startsWith("/website-server/")?"/website-server/":"/";return Array.from(new Set([`${a}${t}php-next/index.js`,`${a}/website-server/php-next/index.js`,`${a}/php-next/index.js`]))}async function nt(r=LatestSupportedPHPVersion,e="asyncify"){switch(r){case"next":return(await tt()).getPHPLoaderModule(e);case"8.5":return(await Promise.resolve().then(function(){return vacio$1})).getPHPLoaderModule();case"8.4":return(await Promise.resolve().then(function(){return vacio$1})).getPHPLoaderModule();case"8.3":return(await import("./web-8-3-BXT3_A4G.js")).getPHPLoaderModule();case"8.2":return(await Promise.resolve().then(function(){return vacio$1})).getPHPLoaderModule();case"8.1":return(await Promise.resolve().then(function(){return vacio$1})).getPHPLoaderModule();case"8.0":return(await Promise.resolve().then(function(){return vacio$1})).getPHPLoaderModule();case"7.4":return(await Promise.resolve().then(function(){return vacio$1})).getPHPLoaderModule();case"5.2":return(await Promise.resolve().then(function(){return vacio$1})).getPHPLoaderModule()}throw new Error(`Unsupported PHP version ${r}`)}function I(r){return Object.fromEntries(Object.entries(r).map(([e,a])=>[a,e]))}function U(r){return new Uint8Array([r>>8&255,r&255])}function P(r){return new Uint8Array([r>>16&255,r>>8&255,r&255])}function ie(r){const e=new ArrayBuffer(8);return new DataView(e).setBigUint64(0,BigInt(r),!1),new Uint8Array(e)}class b{constructor(e){this.offset=0,this.buffer=e,this.view=new DataView(e)}readUint8(){const e=this.view.getUint8(this.offset);return this.offset+=1,e}readUint16(){const e=this.view.getUint16(this.offset);return this.offset+=2,e}readUint32(){const e=this.view.getUint32(this.offset);return this.offset+=4,e}readUint8Array(e){const a=this.buffer.slice(this.offset,this.offset+e);return this.offset+=e,new Uint8Array(a)}isFinished(){return this.offset>=this.buffer.byteLength}}class G{constructor(e){this.offset=0,this.buffer=new ArrayBuffer(e),this.uint8Array=new Uint8Array(this.buffer),this.view=new DataView(this.buffer)}writeUint8(e){this.view.setUint8(this.offset,e),this.offset+=1}writeUint16(e){this.view.setUint16(this.offset,e),this.offset+=2}writeUint32(e){this.view.setUint32(this.offset,e),this.offset+=4}writeUint8Array(e){this.uint8Array.set(e,this.offset),this.offset+=e.length}}const k={server_name:0,max_fragment_length:1,client_certificate_url:2,trusted_ca_keys:3,truncated_hmac:4,status_request:5,user_mapping:6,client_authz:7,server_authz:8,cert_type:9,supported_groups:10,ec_point_formats:11,srp:12,signature_algorithms:13,use_srtp:14,heartbeat:15,application_layer_protocol_negotiation:16,status_request_v2:17,signed_certificate_timestamp:18,client_certificate_type:19,server_certificate_type:20,padding:21,encrypt_then_mac:22,extended_master_secret:23,token_binding:24,cached_info:25,tls_its:26,compress_certificate:27,record_size_limit:28,pwd_protect:29,pwo_clear:30,password_salt:31,ticket_pinning:32,tls_cert_with_extern_psk:33,delegated_credential:34,session_ticket:35,TLMSP:36,TLMSP_proxying:37,TLMSP_delegate:38,supported_ekt_ciphers:39,pre_shared_key:41,early_data:42,supported_versions:43,cookie:44,psk_key_exchange_modes:45,reserved:46,certificate_authorities:47,oid_filters:48,post_handshake_auth:49,signature_algorithms_cert:50,key_share:51,transparency_info:52,connection_id:54,renegotiation_info:65281},st=I(k),ye={host_name:0},it=I(ye);class me{static decodeFromClient(e){const a=new DataView(e.buffer);let t=0;const s=a.getUint16(t);t+=2;const i=[];for(;t<s+2;){const $=e[t];t+=1;const C=a.getUint16(t);t+=2;const L=e.slice(t,t+C);if((t+=C,$)===ye.host_name)i.push({name_type:it[$],name:{host_name:new TextDecoder().decode(L)}});else throw new Error(`Unsupported name type ${$}`)}return{server_name_list:i}}static encodeForClient(e){if(e!=null&&e.server_name_list.length)throw new Error("Encoding non-empty lists for ClientHello is not supported yet. Only empty lists meant for ServerHello are supported today.");const a=new G(4);return a.writeUint16(k.server_name),a.writeUint16(0),a.uint8Array}}const Le={uncompressed:0,ansiX962_compressed_prime:1,ansiX962_compressed_char2:2},ae=I(Le);class ge{static decodeFromClient(e){const a=new b(e.buffer),t=a.readUint8(),s=[];for(let i=0;i<t;i++){const $=a.readUint8();$ in ae&&s.push(ae[$])}return s}static encodeForClient(e){const a=new G(6);return a.writeUint16(k.ec_point_formats),a.writeUint16(2),a.writeUint8(1),a.writeUint8(Le[e]),a.uint8Array}}const Ie={decodeFromClient(r){const e=r[0]??0;return{renegotiatedConnection:r.slice(1,1+e)}},encodeForClient(){const r=k.renegotiation_info,e=new Uint8Array([0]);return new Uint8Array([r>>8&255,r&255,0,e.length,...e])}},Ke={TLS1_CK_PSK_WITH_RC4_128_SHA:138,TLS1_CK_PSK_WITH_3DES_EDE_CBC_SHA:139,TLS1_CK_PSK_WITH_AES_128_CBC_SHA:140,TLS1_CK_PSK_WITH_AES_256_CBC_SHA:141,TLS1_CK_DHE_PSK_WITH_RC4_128_SHA:142,TLS1_CK_DHE_PSK_WITH_3DES_EDE_CBC_SHA:143,TLS1_CK_DHE_PSK_WITH_AES_128_CBC_SHA:144,TLS1_CK_DHE_PSK_WITH_AES_256_CBC_SHA:145,TLS1_CK_RSA_PSK_WITH_RC4_128_SHA:146,TLS1_CK_RSA_PSK_WITH_3DES_EDE_CBC_SHA:147,TLS1_CK_RSA_PSK_WITH_AES_128_CBC_SHA:148,TLS1_CK_RSA_PSK_WITH_AES_256_CBC_SHA:149,TLS1_CK_PSK_WITH_AES_128_GCM_SHA256:168,TLS1_CK_PSK_WITH_AES_256_GCM_SHA384:169,TLS1_CK_DHE_PSK_WITH_AES_128_GCM_SHA256:170,TLS1_CK_DHE_PSK_WITH_AES_256_GCM_SHA384:171,TLS1_CK_RSA_PSK_WITH_AES_128_GCM_SHA256:172,TLS1_CK_RSA_PSK_WITH_AES_256_GCM_SHA384:173,TLS1_CK_PSK_WITH_AES_128_CBC_SHA256:174,TLS1_CK_PSK_WITH_AES_256_CBC_SHA384:175,TLS1_CK_PSK_WITH_NULL_SHA256:176,TLS1_CK_PSK_WITH_NULL_SHA384:177,TLS1_CK_DHE_PSK_WITH_AES_128_CBC_SHA256:178,TLS1_CK_DHE_PSK_WITH_AES_256_CBC_SHA384:179,TLS1_CK_DHE_PSK_WITH_NULL_SHA256:180,TLS1_CK_DHE_PSK_WITH_NULL_SHA384:181,TLS1_CK_RSA_PSK_WITH_AES_128_CBC_SHA256:182,TLS1_CK_RSA_PSK_WITH_AES_256_CBC_SHA384:183,TLS1_CK_RSA_PSK_WITH_NULL_SHA256:184,TLS1_CK_RSA_PSK_WITH_NULL_SHA384:185,TLS1_CK_PSK_WITH_NULL_SHA:44,TLS1_CK_DHE_PSK_WITH_NULL_SHA:45,TLS1_CK_RSA_PSK_WITH_NULL_SHA:46,TLS1_CK_RSA_WITH_AES_128_SHA:47,TLS1_CK_DH_DSS_WITH_AES_128_SHA:48,TLS1_CK_DH_RSA_WITH_AES_128_SHA:49,TLS1_CK_DHE_DSS_WITH_AES_128_SHA:50,TLS1_CK_DHE_RSA_WITH_AES_128_SHA:51,TLS1_CK_ADH_WITH_AES_128_SHA:52,TLS1_CK_RSA_WITH_AES_256_SHA:53,TLS1_CK_DH_DSS_WITH_AES_256_SHA:54,TLS1_CK_DH_RSA_WITH_AES_256_SHA:55,TLS1_CK_DHE_DSS_WITH_AES_256_SHA:56,TLS1_CK_DHE_RSA_WITH_AES_256_SHA:57,TLS1_CK_ADH_WITH_AES_256_SHA:58,TLS1_CK_RSA_WITH_NULL_SHA256:59,TLS1_CK_RSA_WITH_AES_128_SHA256:60,TLS1_CK_RSA_WITH_AES_256_SHA256:61,TLS1_CK_DH_DSS_WITH_AES_128_SHA256:62,TLS1_CK_DH_RSA_WITH_AES_128_SHA256:63,TLS1_CK_DHE_DSS_WITH_AES_128_SHA256:64,TLS1_CK_RSA_WITH_CAMELLIA_128_CBC_SHA:65,TLS1_CK_DH_DSS_WITH_CAMELLIA_128_CBC_SHA:66,TLS1_CK_DH_RSA_WITH_CAMELLIA_128_CBC_SHA:67,TLS1_CK_DHE_DSS_WITH_CAMELLIA_128_CBC_SHA:68,TLS1_CK_DHE_RSA_WITH_CAMELLIA_128_CBC_SHA:69,TLS1_CK_ADH_WITH_CAMELLIA_128_CBC_SHA:70,TLS1_CK_DHE_RSA_WITH_AES_128_SHA256:103,TLS1_CK_DH_DSS_WITH_AES_256_SHA256:104,TLS1_CK_DH_RSA_WITH_AES_256_SHA256:105,TLS1_CK_DHE_DSS_WITH_AES_256_SHA256:106,TLS1_CK_DHE_RSA_WITH_AES_256_SHA256:107,TLS1_CK_ADH_WITH_AES_128_SHA256:108,TLS1_CK_ADH_WITH_AES_256_SHA256:109,TLS1_CK_RSA_WITH_CAMELLIA_256_CBC_SHA:132,TLS1_CK_DH_DSS_WITH_CAMELLIA_256_CBC_SHA:133,TLS1_CK_DH_RSA_WITH_CAMELLIA_256_CBC_SHA:134,TLS1_CK_DHE_DSS_WITH_CAMELLIA_256_CBC_SHA:135,TLS1_CK_DHE_RSA_WITH_CAMELLIA_256_CBC_SHA:136,TLS1_CK_ADH_WITH_CAMELLIA_256_CBC_SHA:137,TLS1_CK_RSA_WITH_SEED_SHA:150,TLS1_CK_DH_DSS_WITH_SEED_SHA:151,TLS1_CK_DH_RSA_WITH_SEED_SHA:152,TLS1_CK_DHE_DSS_WITH_SEED_SHA:153,TLS1_CK_DHE_RSA_WITH_SEED_SHA:154,TLS1_CK_ADH_WITH_SEED_SHA:155,TLS1_CK_RSA_WITH_AES_128_GCM_SHA256:156,TLS1_CK_RSA_WITH_AES_256_GCM_SHA384:157,TLS1_CK_DHE_RSA_WITH_AES_128_GCM_SHA256:158,TLS1_CK_DHE_RSA_WITH_AES_256_GCM_SHA384:159,TLS1_CK_DH_RSA_WITH_AES_128_GCM_SHA256:160,TLS1_CK_DH_RSA_WITH_AES_256_GCM_SHA384:161,TLS1_CK_DHE_DSS_WITH_AES_128_GCM_SHA256:162,TLS1_CK_DHE_DSS_WITH_AES_256_GCM_SHA384:163,TLS1_CK_DH_DSS_WITH_AES_128_GCM_SHA256:164,TLS1_CK_DH_DSS_WITH_AES_256_GCM_SHA384:165,TLS1_CK_ADH_WITH_AES_128_GCM_SHA256:166,TLS1_CK_ADH_WITH_AES_256_GCM_SHA384:167,TLS1_CK_RSA_WITH_AES_128_CCM:49308,TLS1_CK_RSA_WITH_AES_256_CCM:49309,TLS1_CK_DHE_RSA_WITH_AES_128_CCM:49310,TLS1_CK_DHE_RSA_WITH_AES_256_CCM:49311,TLS1_CK_RSA_WITH_AES_128_CCM_8:49312,TLS1_CK_RSA_WITH_AES_256_CCM_8:49313,TLS1_CK_DHE_RSA_WITH_AES_128_CCM_8:49314,TLS1_CK_DHE_RSA_WITH_AES_256_CCM_8:49315,TLS1_CK_PSK_WITH_AES_128_CCM:49316,TLS1_CK_PSK_WITH_AES_256_CCM:49317,TLS1_CK_DHE_PSK_WITH_AES_128_CCM:49318,TLS1_CK_DHE_PSK_WITH_AES_256_CCM:49319,TLS1_CK_PSK_WITH_AES_128_CCM_8:49320,TLS1_CK_PSK_WITH_AES_256_CCM_8:49321,TLS1_CK_DHE_PSK_WITH_AES_128_CCM_8:49322,TLS1_CK_DHE_PSK_WITH_AES_256_CCM_8:49323,TLS1_CK_ECDHE_ECDSA_WITH_AES_128_CCM:49324,TLS1_CK_ECDHE_ECDSA_WITH_AES_256_CCM:49325,TLS1_CK_ECDHE_ECDSA_WITH_AES_128_CCM_8:49326,TLS1_CK_ECDHE_ECDSA_WITH_AES_256_CCM_8:49327,TLS1_CK_RSA_WITH_CAMELLIA_128_CBC_SHA256:186,TLS1_CK_DH_DSS_WITH_CAMELLIA_128_CBC_SHA256:187,TLS1_CK_DH_RSA_WITH_CAMELLIA_128_CBC_SHA256:188,TLS1_CK_DHE_DSS_WITH_CAMELLIA_128_CBC_SHA256:189,TLS1_CK_DHE_RSA_WITH_CAMELLIA_128_CBC_SHA256:190,TLS1_CK_ADH_WITH_CAMELLIA_128_CBC_SHA256:191,TLS1_CK_RSA_WITH_CAMELLIA_256_CBC_SHA256:192,TLS1_CK_DH_DSS_WITH_CAMELLIA_256_CBC_SHA256:193,TLS1_CK_DH_RSA_WITH_CAMELLIA_256_CBC_SHA256:194,TLS1_CK_DHE_DSS_WITH_CAMELLIA_256_CBC_SHA256:195,TLS1_CK_DHE_RSA_WITH_CAMELLIA_256_CBC_SHA256:196,TLS1_CK_ADH_WITH_CAMELLIA_256_CBC_SHA256:197,TLS1_CK_ECDH_ECDSA_WITH_NULL_SHA:49153,TLS1_CK_ECDH_ECDSA_WITH_RC4_128_SHA:49154,TLS1_CK_ECDH_ECDSA_WITH_DES_192_CBC3_SHA:49155,TLS1_CK_ECDH_ECDSA_WITH_AES_128_CBC_SHA:49156,TLS1_CK_ECDH_ECDSA_WITH_AES_256_CBC_SHA:49157,TLS1_CK_ECDHE_ECDSA_WITH_NULL_SHA:49158,TLS1_CK_ECDHE_ECDSA_WITH_RC4_128_SHA:49159,TLS1_CK_ECDHE_ECDSA_WITH_DES_192_CBC3_SHA:49160,TLS1_CK_ECDHE_ECDSA_WITH_AES_128_CBC_SHA:49161,TLS1_CK_ECDHE_ECDSA_WITH_AES_256_CBC_SHA:49162,TLS1_CK_ECDH_RSA_WITH_NULL_SHA:49163,TLS1_CK_ECDH_RSA_WITH_RC4_128_SHA:49164,TLS1_CK_ECDH_RSA_WITH_DES_192_CBC3_SHA:49165,TLS1_CK_ECDH_RSA_WITH_AES_128_CBC_SHA:49166,TLS1_CK_ECDH_RSA_WITH_AES_256_CBC_SHA:49167,TLS1_CK_ECDHE_RSA_WITH_NULL_SHA:49168,TLS1_CK_ECDHE_RSA_WITH_RC4_128_SHA:49169,TLS1_CK_ECDHE_RSA_WITH_DES_192_CBC3_SHA:49170,TLS1_CK_ECDHE_RSA_WITH_AES_128_CBC_SHA:49171,TLS1_CK_ECDHE_RSA_WITH_AES_256_CBC_SHA:49172,TLS1_CK_ECDH_anon_WITH_NULL_SHA:49173,TLS1_CK_ECDH_anon_WITH_RC4_128_SHA:49174,TLS1_CK_ECDH_anon_WITH_DES_192_CBC3_SHA:49175,TLS1_CK_ECDH_anon_WITH_AES_128_CBC_SHA:49176,TLS1_CK_ECDH_anon_WITH_AES_256_CBC_SHA:49177,TLS1_CK_SRP_SHA_WITH_3DES_EDE_CBC_SHA:49178,TLS1_CK_SRP_SHA_RSA_WITH_3DES_EDE_CBC_SHA:49179,TLS1_CK_SRP_SHA_DSS_WITH_3DES_EDE_CBC_SHA:49180,TLS1_CK_SRP_SHA_WITH_AES_128_CBC_SHA:49181,TLS1_CK_SRP_SHA_RSA_WITH_AES_128_CBC_SHA:49182,TLS1_CK_SRP_SHA_DSS_WITH_AES_128_CBC_SHA:49183,TLS1_CK_SRP_SHA_WITH_AES_256_CBC_SHA:49184,TLS1_CK_SRP_SHA_RSA_WITH_AES_256_CBC_SHA:49185,TLS1_CK_SRP_SHA_DSS_WITH_AES_256_CBC_SHA:49186,TLS1_CK_ECDHE_ECDSA_WITH_AES_128_SHA256:49187,TLS1_CK_ECDHE_ECDSA_WITH_AES_256_SHA384:49188,TLS1_CK_ECDH_ECDSA_WITH_AES_128_SHA256:49189,TLS1_CK_ECDH_ECDSA_WITH_AES_256_SHA384:49190,TLS1_CK_ECDHE_RSA_WITH_AES_128_SHA256:49191,TLS1_CK_ECDHE_RSA_WITH_AES_256_SHA384:49192,TLS1_CK_ECDH_RSA_WITH_AES_128_SHA256:49193,TLS1_CK_ECDH_RSA_WITH_AES_256_SHA384:49194,TLS1_CK_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256:49195,TLS1_CK_ECDHE_ECDSA_WITH_AES_256_GCM_SHA384:49196,TLS1_CK_ECDH_ECDSA_WITH_AES_128_GCM_SHA256:49197,TLS1_CK_ECDH_ECDSA_WITH_AES_256_GCM_SHA384:49198,TLS1_CK_ECDHE_RSA_WITH_AES_128_GCM_SHA256:49199,TLS1_CK_ECDHE_RSA_WITH_AES_256_GCM_SHA384:49200,TLS1_CK_ECDH_RSA_WITH_AES_128_GCM_SHA256:49201,TLS1_CK_ECDH_RSA_WITH_AES_256_GCM_SHA384:49202,TLS1_CK_ECDHE_PSK_WITH_RC4_128_SHA:49203,TLS1_CK_ECDHE_PSK_WITH_3DES_EDE_CBC_SHA:49204,TLS1_CK_ECDHE_PSK_WITH_AES_128_CBC_SHA:49205,TLS1_CK_ECDHE_PSK_WITH_AES_256_CBC_SHA:49206,TLS1_CK_ECDHE_PSK_WITH_AES_128_CBC_SHA256:49207,TLS1_CK_ECDHE_PSK_WITH_AES_256_CBC_SHA384:49208,TLS1_CK_ECDHE_PSK_WITH_NULL_SHA:49209,TLS1_CK_ECDHE_PSK_WITH_NULL_SHA256:49210,TLS1_CK_ECDHE_PSK_WITH_NULL_SHA384:49211,TLS1_CK_ECDHE_ECDSA_WITH_CAMELLIA_128_CBC_SHA256:49266,TLS1_CK_ECDHE_ECDSA_WITH_CAMELLIA_256_CBC_SHA384:49267,TLS1_CK_ECDH_ECDSA_WITH_CAMELLIA_128_CBC_SHA256:49268,TLS1_CK_ECDH_ECDSA_WITH_CAMELLIA_256_CBC_SHA384:49269,TLS1_CK_ECDHE_RSA_WITH_CAMELLIA_128_CBC_SHA256:49270,TLS1_CK_ECDHE_RSA_WITH_CAMELLIA_256_CBC_SHA384:49271,TLS1_CK_ECDH_RSA_WITH_CAMELLIA_128_CBC_SHA256:49272,TLS1_CK_ECDH_RSA_WITH_CAMELLIA_256_CBC_SHA384:49273,TLS1_CK_PSK_WITH_CAMELLIA_128_CBC_SHA256:49300,TLS1_CK_PSK_WITH_CAMELLIA_256_CBC_SHA384:49301,TLS1_CK_DHE_PSK_WITH_CAMELLIA_128_CBC_SHA256:49302,TLS1_CK_DHE_PSK_WITH_CAMELLIA_256_CBC_SHA384:49303,TLS1_CK_RSA_PSK_WITH_CAMELLIA_128_CBC_SHA256:49304,TLS1_CK_RSA_PSK_WITH_CAMELLIA_256_CBC_SHA384:49305,TLS1_CK_ECDHE_PSK_WITH_CAMELLIA_128_CBC_SHA256:49306,TLS1_CK_ECDHE_PSK_WITH_CAMELLIA_256_CBC_SHA384:49307,TLS1_CK_ECDHE_RSA_WITH_CHACHA20_POLY1305:52392,TLS1_CK_ECDHE_ECDSA_WITH_CHACHA20_POLY1305:52393,TLS1_CK_DHE_RSA_WITH_CHACHA20_POLY1305:52394,TLS1_CK_PSK_WITH_CHACHA20_POLY1305:52395,TLS1_CK_ECDHE_PSK_WITH_CHACHA20_POLY1305:52396,TLS1_CK_DHE_PSK_WITH_CHACHA20_POLY1305:52397,TLS1_CK_RSA_PSK_WITH_CHACHA20_POLY1305:52398},oe=I(Ke),De={secp256r1:23,secp384r1:24,secp521r1:25,x25519:29,x448:30},_e=I(De);class at{static decodeFromClient(e){const a=new b(e.buffer);a.readUint16();const t=[];for(;!a.isFinished();){const s=a.readUint16();s in _e&&t.push(_e[s])}return t}static encodeForClient(e){const a=new G(6);return a.writeUint16(k.supported_groups),a.writeUint16(2),a.writeUint16(De[e]),a.uint8Array}}const ee={anonymous:0,rsa:1,dsa:2,ecdsa:3},ce=I(ee),te={none:0,md5:1,sha1:2,sha224:3,sha256:4,sha384:5,sha512:6},Se=I(te);class ot{static decodeFromClient(e){const a=new b(e.buffer);a.readUint16();const t=[];for(;!a.isFinished();){const s=a.readUint8(),i=a.readUint8();if(ce[i]){if(!Se[s]){T$1.warn(`Unknown hash algorithm: ${s}`);continue}t.push({algorithm:ce[i],hash:Se[s]})}}return t}static encodeforClient(e,a){const t=new G(6);return t.writeUint16(k.signature_algorithms),t.writeUint16(2),t.writeUint8(te[e]),t.writeUint8(ee[a]),t.uint8Array}}const le={server_name:me,signature_algorithms:ot,supported_groups:at,ec_point_formats:ge,renegotiation_info:Ie};function _t(r){const e=new b(r.buffer),a=[];for(;!e.isFinished();){const t=e.offset,s=e.readUint16(),i=st[s],$=e.readUint16(),C=e.readUint8Array($);if(!(i in le))continue;const L=le[i];a.push({type:i,data:L.decodeFromClient(C),raw:r.slice(t,t+4+$)})}return a}async function X(r,e,a,t){const s=V$1([e,a]),i=await crypto.subtle.importKey("raw",r,{name:"HMAC",hash:{name:"SHA-256"}},!1,["sign"]);let $=s;const C=[];for(;V$1(C).byteLength<t;){$=await he(i,$);const L=V$1([$,s]),H=await he(i,L);C.push(H)}return V$1(C).slice(0,t)}async function he(r,e){return await crypto.subtle.sign({name:"HMAC",hash:"SHA-256"},r,e)}const ct={Null:0},We={Warning:1,Fatal:2},Pe=I(We),be={CloseNotify:0,UnexpectedMessage:10,BadRecordMac:20,DecryptionFailed:21,RecordOverflow:22,DecompressionFailure:30,HandshakeFailure:40,NoCertificate:41,BadCertificate:42,UnsupportedCertificate:43,CertificateRevoked:44,CertificateExpired:45,CertificateUnknown:46,IllegalParameter:47,UnknownCa:48,AccessDenied:49,DecodeError:50,DecryptError:51,ExportRestriction:60,ProtocolVersion:70,InsufficientSecurity:71,InternalError:80,UserCanceled:90,NoRenegotiation:100,UnsupportedExtension:110},Re=I(be),d={ChangeCipherSpec:20,Alert:21,Handshake:22,ApplicationData:23},y={HelloRequest:0,ClientHello:1,ServerHello:2,Certificate:11,ServerKeyExchange:12,ServerHelloDone:14,ClientKeyExchange:16,Finished:20},St={NamedCurve:3},lt={secp256r1:23};class Z extends Error{}const j=new Uint8Array([3,3]),ht=crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},!0,["deriveKey","deriveBits"]);class ut{constructor(){this.receivedRecordSequenceNumber=0,this.sentRecordSequenceNumber=0,this.closed=!1,this.receivedBytesBuffer=new Uint8Array,this.receivedTLSRecords=[],this.partialTLSMessages={},this.handshakeMessages=[],this.MAX_CHUNK_SIZE=1024*16,this.clientEnd={upstream:new TransformStream,downstream:new TransformStream},this.clientDownstreamWriter=this.clientEnd.downstream.writable.getWriter(),this.clientUpstreamReader=this.clientEnd.upstream.readable.getReader(),this.serverEnd={upstream:new TransformStream,downstream:Ct(this.MAX_CHUNK_SIZE)},this.serverUpstreamWriter=this.serverEnd.upstream.writable.getWriter();const e=this;this.serverEnd.downstream.readable.pipeTo(new WritableStream({async write(a){await e.writeTLSRecord(d.ApplicationData,a)},async abort(a){e.clientDownstreamWriter.releaseLock(),e.clientEnd.downstream.writable.abort(a),e.close()},close(){e.close()}})).catch(()=>{})}async close(){if(!this.closed){this.closed=!0;try{await this.clientDownstreamWriter.close()}catch{}try{await this.clientUpstreamReader.cancel()}catch{}try{await this.serverUpstreamWriter.close()}catch{}try{await this.clientEnd.upstream.readable.cancel()}catch{}try{await this.clientEnd.downstream.writable.close()}catch{}}}async TLSHandshake(e,a){const t=await this.readNextHandshakeMessage(y.ClientHello);if(!t.body.cipher_suites.length)throw new Error("Client did not propose any supported cipher suites.");const s=crypto.getRandomValues(new Uint8Array(32));await this.writeTLSRecord(d.Handshake,B.serverHello(t.body,s,ct.Null)),await this.writeTLSRecord(d.Handshake,B.certificate(a));const i=await ht,$=t.body.random,C=await B.ECDHEServerKeyExchange($,s,i,e);await this.writeTLSRecord(d.Handshake,C),await this.writeTLSRecord(d.Handshake,B.serverHelloDone());const L=await this.readNextHandshakeMessage(y.ClientKeyExchange);await this.readNextMessage(d.ChangeCipherSpec),this.sessionKeys=await this.deriveSessionKeys({clientRandom:$,serverRandom:s,serverPrivateKey:i.privateKey,clientPublicKey:await crypto.subtle.importKey("raw",L.body.exchange_keys,{name:"ECDH",namedCurve:"P-256"},!1,[])}),await this.readNextHandshakeMessage(y.Finished),await this.writeTLSRecord(d.ChangeCipherSpec,B.changeCipherSpec()),await this.writeTLSRecord(d.Handshake,await B.createFinishedMessage(this.handshakeMessages,this.sessionKeys.masterSecret)),this.handshakeMessages=[],this.pollForClientMessages()}async deriveSessionKeys({clientRandom:e,serverRandom:a,serverPrivateKey:t,clientPublicKey:s}){const i=await crypto.subtle.deriveBits({name:"ECDH",public:s},t,256),$=new Uint8Array(await X(i,new TextEncoder().encode("master secret"),D$2([e,a]),48)),C=await X($,new TextEncoder().encode("key expansion"),D$2([a,e]),40),L=new b(C),H=L.readUint8Array(16),N=L.readUint8Array(16),Y=L.readUint8Array(4),pe=L.readUint8Array(4);return{masterSecret:$,clientWriteKey:await crypto.subtle.importKey("raw",H,{name:"AES-GCM"},!1,["encrypt","decrypt"]),serverWriteKey:await crypto.subtle.importKey("raw",N,{name:"AES-GCM"},!1,["encrypt","decrypt"]),clientIV:Y,serverIV:pe}}async readNextHandshakeMessage(e){const a=await this.readNextMessage(d.Handshake);if(a.msg_type!==e)throw new Error(`Expected ${e} message`);return a}async readNextMessage(e){let a,t=!1;do a=await this.readNextTLSRecord(e),t=await this.accumulateUntilMessageIsComplete(a);while(t===!1);const s=m.TLSMessage(a.type,t);return a.type===d.Handshake&&this.handshakeMessages.push(a.fragment),s}async readNextTLSRecord(e){for(;;){for(let C=0;C<this.receivedTLSRecords.length;C++){const L=this.receivedTLSRecords[C];if(L.type===e)return this.receivedTLSRecords.splice(C,1),L}const a=await this.pollBytes(5),t=a[3]<<8|a[4],s=a[0],i=await this.pollBytes(t),$={type:s,version:{major:a[1],minor:a[2]},length:t,fragment:this.sessionKeys&&s!==d.ChangeCipherSpec?await this.decryptData(s,i):i};if($.type===d.Alert){const C=$.fragment[0],L=$.fragment[1],H=Pe[C],N=Re[L];throw C===We.Warning&&L===be.CloseNotify?new Z("TLS connection closed by peer (CloseNotify)"):new Error(`TLS alert received: ${H} ${N}`)}this.receivedTLSRecords.push($)}}async pollBytes(e){for(;this.receivedBytesBuffer.length<e;){const{value:t,done:s}=await this.clientUpstreamReader.read();if(s)throw await this.close(),new Z("TLS connection closed");if(this.receivedBytesBuffer=D$2([this.receivedBytesBuffer,t]),this.receivedBytesBuffer.length>=e)break;await new Promise(i=>setTimeout(i,100))}const a=this.receivedBytesBuffer.slice(0,e);return this.receivedBytesBuffer=this.receivedBytesBuffer.slice(e),a}async pollForClientMessages(){try{for(;;){const e=await this.readNextMessage(d.ApplicationData);this.serverUpstreamWriter.write(e.body)}}catch(e){if(e instanceof Z)return;throw e}}async decryptData(e,a){const t=this.sessionKeys.clientIV,s=a.slice(0,8),i=new Uint8Array([...t,...s]),$=await crypto.subtle.decrypt({name:"AES-GCM",iv:i,additionalData:new Uint8Array([...ie(this.receivedRecordSequenceNumber),e,...j,...U(a.length-8-16)]),tagLength:128},this.sessionKeys.clientWriteKey,a.slice(8));return++this.receivedRecordSequenceNumber,new Uint8Array($)}async accumulateUntilMessageIsComplete(e){this.partialTLSMessages[e.type]=D$2([this.partialTLSMessages[e.type]||new Uint8Array,e.fragment]);const a=this.partialTLSMessages[e.type];switch(e.type){case d.Handshake:{if(a.length<4)return!1;const t=a[1]<<8|a[2];if(a.length<3+t)return!1;break}case d.Alert:{if(a.length<2)return!1;break}case d.ChangeCipherSpec:case d.ApplicationData:break;default:throw new Error(`TLS: Unsupported record type ${e.type}`)}return delete this.partialTLSMessages[e.type],a}async writeTLSRecord(e,a){e===d.Handshake&&this.handshakeMessages.push(a),this.sessionKeys&&e!==d.ChangeCipherSpec&&(a=await this.encryptData(e,a));const t=j,s=a.length,i=new Uint8Array(5);i[0]=e,i[1]=t[0],i[2]=t[1],i[3]=s>>8&255,i[4]=s&255;const $=D$2([i,a]);this.clientDownstreamWriter.write($)}async encryptData(e,a){const t=this.sessionKeys.serverIV,s=crypto.getRandomValues(new Uint8Array(8)),i=new Uint8Array([...t,...s]),$=new Uint8Array([...ie(this.sentRecordSequenceNumber),e,...j,...U(a.length)]),C=await crypto.subtle.encrypt({name:"AES-GCM",iv:i,additionalData:$,tagLength:128},this.sessionKeys.serverWriteKey,a);return++this.sentRecordSequenceNumber,D$2([s,new Uint8Array(C)])}}class m{static TLSMessage(e,a){switch(e){case d.Handshake:return m.clientHandshake(a);case d.Alert:return m.alert(a);case d.ChangeCipherSpec:return m.changeCipherSpec();case d.ApplicationData:return m.applicationData(a);default:throw new Error(`TLS: Unsupported TLS record type ${e}`)}}static parseCipherSuites(e){const a=new b(e);a.readUint16();const t=[];for(;!a.isFinished();){const s=a.readUint16();s in oe&&t.push(oe[s])}return t}static applicationData(e){return{type:d.ApplicationData,body:e}}static changeCipherSpec(){return{type:d.ChangeCipherSpec,body:new Uint8Array}}static alert(e){return{type:d.Alert,level:Pe[e[0]],description:Re[e[1]]}}static clientHandshake(e){const a=e[0],t=e[1]<<16|e[2]<<8|e[3],s=e.slice(4);let i;switch(a){case y.HelloRequest:i=m.clientHelloRequestPayload();break;case y.ClientHello:i=m.clientHelloPayload(s);break;case y.ClientKeyExchange:i=m.clientKeyExchangePayload(s);break;case y.Finished:i=m.clientFinishedPayload(s);break;default:throw new Error(`Invalid handshake type ${a}`)}return{type:d.Handshake,msg_type:a,length:t,body:i}}static clientHelloRequestPayload(){return{}}static clientHelloPayload(e){const a=new b(e.buffer),t={client_version:a.readUint8Array(2),random:a.readUint8Array(32)},s=a.readUint8();t.session_id=a.readUint8Array(s);const i=a.readUint16();t.cipher_suites=m.parseCipherSuites(a.readUint8Array(i).buffer);const $=a.readUint8();t.compression_methods=a.readUint8Array($);const C=a.readUint16();return t.extensions=_t(a.readUint8Array(C)),t}static clientKeyExchangePayload(e){return{exchange_keys:e.slice(1,e.length)}}static clientFinishedPayload(e){return{verify_data:e}}}function Ct(r){return new TransformStream({transform(e,a){for(;e.length>0;)a.enqueue(e.slice(0,r)),e=e.slice(r)}})}class B{static certificate(e){const a=[];for(const i of e)a.push(P(i.byteLength)),a.push(new Uint8Array(i));const t=D$2(a),s=new Uint8Array([...P(t.byteLength),...t]);return new Uint8Array([y.Certificate,...P(s.length),...s])}static async ECDHEServerKeyExchange(e,a,t,s){const i=new Uint8Array(await crypto.subtle.exportKey("raw",t.publicKey)),$=new Uint8Array([St.NamedCurve,...U(lt.secp256r1),i.byteLength,...i]),C=await crypto.subtle.sign({name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},s,new Uint8Array([...e,...a,...$])),L=new Uint8Array(C),H=new Uint8Array([te.sha256,ee.rsa]),N=new Uint8Array([...$,...H,...U(L.length),...L]);return new Uint8Array([y.ServerKeyExchange,...P(N.length),...N])}static serverHello(e,a,t){const s=e.extensions.map(L=>{switch(L.type){case"server_name":return me.encodeForClient();case"ec_point_formats":return ge.encodeForClient("uncompressed");case"renegotiation_info":return Ie.encodeForClient()}}).filter(L=>L!==void 0),i=D$2(s),$=new Uint8Array,C=new Uint8Array([...j,...a,$.length,...$,...U(Ke.TLS1_CK_ECDHE_RSA_WITH_AES_128_GCM_SHA256),t,...U(i.length),...i]);return new Uint8Array([y.ServerHello,...P(C.length),...C])}static serverHelloDone(){return new Uint8Array([y.ServerHelloDone,...P(0)])}static async createFinishedMessage(e,a){const t=await crypto.subtle.digest("SHA-256",D$2(e)),s=new Uint8Array(await X(a,new TextEncoder().encode("server finished"),t,12));return new Uint8Array([y.Finished,...P(s.length),...s])}static changeCipherSpec(){return new Uint8Array([1])}}function At(r,e){return dt.generateCertificate(r,e)}class dt{static async generateCertificate(e,a){const t=await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",hash:"SHA-256",modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},!0,["sign","verify"]),s=await this.signingRequest(e,t.publicKey),i=await this.sign(s,a?.privateKey??t.privateKey);return{keyPair:t,certificate:i,tbsCertificate:s,tbsDescription:e}}static async sign(e,a){const t=await crypto.subtle.sign({name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},a,e.buffer);return S.sequence([new Uint8Array(e.buffer),this.signatureAlgorithm("sha256WithRSAEncryption"),S.bitString(new Uint8Array(t))])}static async signingRequest(e,a){const t=[];return e.keyUsage&&t.push(this.keyUsage(e.keyUsage)),e.extKeyUsage&&t.push(this.extKeyUsage(e.extKeyUsage)),e.subjectAltNames&&t.push(this.subjectAltName(e.subjectAltNames)),e.nsCertType&&t.push(this.nsCertType(e.nsCertType)),e.basicConstraints&&t.push(this.basicConstraints(e.basicConstraints)),S.sequence([this.version(e.version),this.serialNumber(e.serialNumber),this.signatureAlgorithm(e.signatureAlgorithm),this.distinguishedName(e.issuer??e.subject),this.validity(e.validity),this.distinguishedName(e.subject),await this.subjectPublicKeyInfo(a),this.extensions(t)])}static version(e=2){return S.ASN1(160,S.integer(new Uint8Array([e])))}static serialNumber(e=crypto.getRandomValues(new Uint8Array(4))){return S.integer(e)}static signatureAlgorithm(e="sha256WithRSAEncryption"){return S.sequence([S.objectIdentifier(D(e)),S.null()])}static async subjectPublicKeyInfo(e){return new Uint8Array(await crypto.subtle.exportKey("spki",e))}static extensions(e){return S.ASN1(163,S.sequence(e))}static distinguishedName(e){const a=[];for(const[t,s]of Object.entries(e)){const i=[S.objectIdentifier(D(t))];t==="countryName"?i.push(S.printableString(s)):i.push(S.utf8String(s)),a.push(S.set([S.sequence(i)]))}return S.sequence(a)}static validity(e){return S.sequence([S.ASN1(p.UTCTime,new TextEncoder().encode(Ce(e?.notBefore??new Date))),S.ASN1(p.UTCTime,new TextEncoder().encode(Ce(e?.notAfter??ft(new Date,10))))])}static basicConstraints({ca:e=!0,pathLenConstraint:a=void 0}){const t=[S.boolean(e)];return a!==void 0&&t.push(S.integer(new Uint8Array([a]))),S.sequence([S.objectIdentifier(D("basicConstraints")),S.octetString(S.sequence(t))])}static keyUsage(e){const a=new Uint8Array([0]);return e!=null&&e.digitalSignature&&(a[0]|=1),e!=null&&e.nonRepudiation&&(a[0]|=2),e!=null&&e.keyEncipherment&&(a[0]|=4),e!=null&&e.dataEncipherment&&(a[0]|=8),e!=null&&e.keyAgreement&&(a[0]|=16),e!=null&&e.keyCertSign&&(a[0]|=32),e!=null&&e.cRLSign&&(a[0]|=64),e!=null&&e.encipherOnly&&(a[0]|=128),e!=null&&e.decipherOnly&&(a[0]|=64),S.sequence([S.objectIdentifier(D("keyUsage")),S.boolean(!0),S.octetString(S.bitString(a))])}static extKeyUsage(e={}){return S.sequence([S.objectIdentifier(D("extKeyUsage")),S.boolean(!0),S.octetString(S.sequence(Object.entries(e).map(([a,t])=>t?S.objectIdentifier(D(a)):S.null())))])}static nsCertType(e){const a=new Uint8Array([0]);return e.client&&(a[0]|=1),e.server&&(a[0]|=2),e.email&&(a[0]|=4),e.objsign&&(a[0]|=8),e.sslCA&&(a[0]|=16),e.emailCA&&(a[0]|=32),e.objCA&&(a[0]|=64),S.sequence([S.objectIdentifier(D("nsCertType")),S.octetString(a)])}static subjectAltName(e){var a,t;const s=((a=e.dnsNames)==null?void 0:a.map(C=>{const L=S.ia5String(C);return S.contextSpecific(2,L)}))||[],i=((t=e.ipAddresses)==null?void 0:t.map(C=>{const L=S.ia5String(C);return S.contextSpecific(7,L)}))||[],$=S.octetString(S.sequence([...s,...i]));return S.sequence([S.objectIdentifier(D("subjectAltName")),S.boolean(!0),$])}}const Ht={"1.2.840.113549.1.1.1":"rsaEncryption","1.2.840.113549.1.1.4":"md5WithRSAEncryption","1.2.840.113549.1.1.5":"sha1WithRSAEncryption","1.2.840.113549.1.1.7":"RSAES-OAEP","1.2.840.113549.1.1.8":"mgf1","1.2.840.113549.1.1.9":"pSpecified","1.2.840.113549.1.1.10":"RSASSA-PSS","1.2.840.113549.1.1.11":"sha256WithRSAEncryption","1.2.840.113549.1.1.12":"sha384WithRSAEncryption","1.2.840.113549.1.1.13":"sha512WithRSAEncryption","1.3.101.112":"EdDSA25519","1.2.840.10040.4.3":"dsa-with-sha1","1.3.14.3.2.7":"desCBC","1.3.14.3.2.26":"sha1","1.3.14.3.2.29":"sha1WithRSASignature","2.16.840.1.101.3.4.2.1":"sha256","2.16.840.1.101.3.4.2.2":"sha384","2.16.840.1.101.3.4.2.3":"sha512","2.16.840.1.101.3.4.2.4":"sha224","2.16.840.1.101.3.4.2.5":"sha512-224","2.16.840.1.101.3.4.2.6":"sha512-256","1.2.840.113549.2.2":"md2","1.2.840.113549.2.5":"md5","1.2.840.113549.1.7.1":"data","1.2.840.113549.1.7.2":"signedData","1.2.840.113549.1.7.3":"envelopedData","1.2.840.113549.1.7.4":"signedAndEnvelopedData","1.2.840.113549.1.7.5":"digestedData","1.2.840.113549.1.7.6":"encryptedData","1.2.840.113549.1.9.1":"emailAddress","1.2.840.113549.1.9.2":"unstructuredName","1.2.840.113549.1.9.3":"contentType","1.2.840.113549.1.9.4":"messageDigest","1.2.840.113549.1.9.5":"signingTime","1.2.840.113549.1.9.6":"counterSignature","1.2.840.113549.1.9.7":"challengePassword","1.2.840.113549.1.9.8":"unstructuredAddress","1.2.840.113549.1.9.14":"extensionRequest","1.2.840.113549.1.9.20":"friendlyName","1.2.840.113549.1.9.21":"localKeyId","1.2.840.113549.1.9.22.1":"x509Certificate","1.2.840.113549.1.12.10.1.1":"keyBag","1.2.840.113549.1.12.10.1.2":"pkcs8ShroudedKeyBag","1.2.840.113549.1.12.10.1.3":"certBag","1.2.840.113549.1.12.10.1.4":"crlBag","1.2.840.113549.1.12.10.1.5":"secretBag","1.2.840.113549.1.12.10.1.6":"safeContentsBag","1.2.840.113549.1.5.13":"pkcs5PBES2","1.2.840.113549.1.5.12":"pkcs5PBKDF2","1.2.840.113549.1.12.1.1":"pbeWithSHAAnd128BitRC4","1.2.840.113549.1.12.1.2":"pbeWithSHAAnd40BitRC4","1.2.840.113549.1.12.1.3":"pbeWithSHAAnd3-KeyTripleDES-CBC","1.2.840.113549.1.12.1.4":"pbeWithSHAAnd2-KeyTripleDES-CBC","1.2.840.113549.1.12.1.5":"pbeWithSHAAnd128BitRC2-CBC","1.2.840.113549.1.12.1.6":"pbewithSHAAnd40BitRC2-CBC","1.2.840.113549.2.7":"hmacWithSHA1","1.2.840.113549.2.8":"hmacWithSHA224","1.2.840.113549.2.9":"hmacWithSHA256","1.2.840.113549.2.10":"hmacWithSHA384","1.2.840.113549.2.11":"hmacWithSHA512","1.2.840.113549.3.7":"des-EDE3-CBC","2.16.840.1.101.3.4.1.2":"aes128-CBC","2.16.840.1.101.3.4.1.22":"aes192-CBC","2.16.840.1.101.3.4.1.42":"aes256-CBC","2.5.4.3":"commonName","2.5.4.4":"surname","2.5.4.5":"serialNumber","2.5.4.6":"countryName","2.5.4.7":"localityName","2.5.4.8":"stateOrProvinceName","2.5.4.9":"streetAddress","2.5.4.10":"organizationName","2.5.4.11":"organizationalUnitName","2.5.4.12":"title","2.5.4.13":"description","2.5.4.15":"businessCategory","2.5.4.17":"postalCode","2.5.4.42":"givenName","1.3.6.1.4.1.311.60.2.1.2":"jurisdictionOfIncorporationStateOrProvinceName","1.3.6.1.4.1.311.60.2.1.3":"jurisdictionOfIncorporationCountryName","2.16.840.1.113730.1.1":"nsCertType","2.16.840.1.113730.1.13":"nsComment","2.5.29.14":"subjectKeyIdentifier","2.5.29.15":"keyUsage","2.5.29.17":"subjectAltName","2.5.29.18":"issuerAltName","2.5.29.19":"basicConstraints","2.5.29.31":"cRLDistributionPoints","2.5.29.32":"certificatePolicies","2.5.29.35":"authorityKeyIdentifier","2.5.29.37":"extKeyUsage","1.3.6.1.4.1.11129.2.4.2":"timestampList","1.3.6.1.5.5.7.1.1":"authorityInfoAccess","1.3.6.1.5.5.7.3.1":"serverAuth","1.3.6.1.5.5.7.3.2":"clientAuth","1.3.6.1.5.5.7.3.3":"codeSigning","1.3.6.1.5.5.7.3.4":"emailProtection","1.3.6.1.5.5.7.3.8":"timeStamping"};function D(r){for(const[e,a]of Object.entries(Ht))if(a===r)return e;throw new Error(`OID not found for name: ${r}`)}const ue=32,p={Boolean:1,Integer:2,BitString:3,OctetString:4,Null:5,OID:6,Utf8String:12,Sequence:16|ue,Set:17|ue,PrintableString:19,IA5String:22,UTCTime:23};class S{static length_(e){if(e<128)return new Uint8Array([e]);{let a=e;const t=[];for(;a>0;)t.unshift(a&255),a>>=8;const s=t.length,i=new Uint8Array(1+s);i[0]=128|s;for(let $=0;$<s;$++)i[$+1]=t[$];return i}}static ASN1(e,a){const t=S.length_(a.length),s=new Uint8Array(1+t.length+a.length);return s[0]=e,s.set(t,1),s.set(a,1+t.length),s}static integer(e){let a=0;for(;a<e.length-1&&e[a]===0&&e[a+1]<128;)a++;if(a>0&&(e=e.subarray(a)),e[0]>127){const t=new Uint8Array(e.length+1);t[0]=0,t.set(e,1),e=t}return S.ASN1(p.Integer,e)}static bitString(e){const a=new Uint8Array([0]),t=new Uint8Array(a.length+e.length);return t.set(a),t.set(e,a.length),S.ASN1(p.BitString,t)}static octetString(e){return S.ASN1(p.OctetString,e)}static null(){return S.ASN1(p.Null,new Uint8Array(0))}static objectIdentifier(e){const a=e.split(".").map(Number),t=[a[0]*40+a[1]];for(let s=2;s<a.length;s++){let i=a[s];const $=[];do $.unshift(i&127),i>>=7;while(i>0);for(let C=0;C<$.length-1;C++)$[C]|=128;t.push(...$)}return S.ASN1(p.OID,new Uint8Array(t))}static utf8String(e){const a=new TextEncoder().encode(e);return S.ASN1(p.Utf8String,a)}static printableString(e){const a=new TextEncoder().encode(e);return S.ASN1(p.PrintableString,a)}static sequence(e){return S.ASN1(p.Sequence,D$2(e))}static set(e){return S.ASN1(p.Set,D$2(e))}static ia5String(e){const a=new TextEncoder().encode(e);return S.ASN1(p.IA5String,a)}static contextSpecific(e,a,t=!1){const s=(t?160:128)|e;return S.ASN1(s,a)}static boolean(e){return S.ASN1(p.Boolean,new Uint8Array([e?255:0]))}}function Ce(r){const e=r.getUTCFullYear().toString().substr(2),a=F(r.getUTCMonth()+1),t=F(r.getUTCDate()),s=F(r.getUTCHours()),i=F(r.getUTCMinutes()),$=F(r.getUTCSeconds());return`${e}${a}${t}${s}${i}${$}Z`}function F(r){return r.toString().padStart(2,"0")}function ft(r,e){const a=new Date(r);return a.setUTCFullYear(a.getUTCFullYear()+e),a}class Et extends TransformStream{constructor(){let e=new Uint8Array(0),a="SCAN_CHUNK_SIZE",t=0;super({transform(s,i){for(e=D$2([e,s]);e.length>0;)if(a==="SCAN_CHUNK_SIZE"){if(e.length<3)return;let $=0;for(;$<e.length;){const H=e[$];if(!(H>=48&&H<=57||H>=97&&H<=102||H>=65&&H<=70))break;$++}if($===0)throw new Error("Invalid chunk size format");if(e.length<$+2)return;if(e[$]!==13||e[$+1]!==10)throw new Error("Invalid chunk size format. Expected CRLF after chunk size");const C=new TextDecoder().decode(e.slice(0,$)),L=parseInt(C,16);if(e=e.slice($+2),L===0){a="SCAN_FINAL_CHUNK",i.terminate();return}t=L,a="SCAN_CHUNK_DATA"}else if(a==="SCAN_CHUNK_DATA"){const $=Math.min(t,e.length),C=e.slice(0,$);e=e.slice($),t-=$,i.enqueue(C),t===0&&(a="SCAN_CHUNK_TRAILER")}else if(a==="SCAN_CHUNK_TRAILER"){if(e.length<2)return;if(e[0]!==13||e[1]!==10)throw new Error("Invalid chunk trailer format. Expected CRLF after chunk data");e=e.slice(2),a="SCAN_CHUNK_SIZE"}}})}}const Tt=(r,e)=>({...r,websocket:{url:(a,t,s)=>`ws://playground.internal/?${new URLSearchParams({host:t,port:s}).toString()}`,subprotocol:"binary",decorator:()=>class extends wt{constructor(a,t){super(a,t,{CAroot:e.CAroot,corsProxyUrl:e.corsProxyUrl})}}}});class wt{constructor(e,a,{CAroot:t,corsProxyUrl:s,outputType:i="messages"}={}){this.CONNECTING=0,this.OPEN=1,this.CLOSING=2,this.CLOSED=3,this.readyState=this.CONNECTING,this.binaryType="blob",this.bufferedAmount=0,this.extensions="",this.protocol="ws",this.host="",this.port=0,this.listeners=new Map,this.clientUpstream=new TransformStream,this.clientUpstreamWriter=this.clientUpstream.writable.getWriter(),this.clientDownstream=new TransformStream,this.fetchInitiated=!1,this.bufferedBytesFromClient=new Uint8Array(0),this.url=e,this.options=a;const $=new URL(e);this.host=$.searchParams.get("host"),this.port=parseInt($.searchParams.get("port"),10),this.binaryType="arraybuffer",this.corsProxyUrl=s,this.CAroot=t,i==="messages"&&this.clientDownstream.readable.pipeTo(new WritableStream({write:C=>{this.emit("message",{data:C})},abort:()=>{this.emit("error",new Error("ECONNREFUSED")),this.close()},close:()=>{this.close()}})).catch(()=>{}),this.readyState=this.OPEN,this.emit("open")}on(e,a){this.addEventListener(e,a)}once(e,a){const t=s=>{a(s),this.removeEventListener(e,t)};this.addEventListener(e,t)}addEventListener(e,a){this.listeners.has(e)||this.listeners.set(e,new Set),this.listeners.get(e).add(a)}removeListener(e,a){this.removeEventListener(e,a)}removeEventListener(e,a){const t=this.listeners.get(e);t&&t.delete(a)}emit(e,a={}){e==="message"?this.onmessage(a):e==="close"?this.onclose(a):e==="error"?this.onerror(a):e==="open"&&this.onopen(a);const t=this.listeners.get(e);if(t)for(const s of t)s(a)}onclose(e){}onerror(e){}onmessage(e){}onopen(e){}send(e){if(!(this.readyState===this.CLOSING||this.readyState===this.CLOSED)&&(this.clientUpstreamWriter.write(new Uint8Array(e)),!this.fetchInitiated))switch(this.bufferedBytesFromClient=D$2([this.bufferedBytesFromClient,new Uint8Array(e)]),yt(this.port,this.bufferedBytesFromClient)){case!1:return;case"other":this.emit("error",new Error("Unsupported protocol")),this.close();break;case"tls":this.fetchOverTLS(),this.fetchInitiated=!0;break;case"http":this.fetchOverHTTP(),this.fetchInitiated=!0;break}}async fetchOverTLS(){if(!this.CAroot)throw new Error("TLS protocol is only supported when the TCPOverFetchWebsocket is instantiated with a CAroot");const e=await At({subject:{commonName:this.host,organizationName:this.host,countryName:"US"},issuer:this.CAroot.tbsDescription.subject},this.CAroot.keyPair),a=new ut;this.clientUpstream.readable.pipeTo(a.clientEnd.upstream.writable).catch(()=>{}),a.clientEnd.downstream.readable.pipeTo(this.clientDownstream.writable).catch(()=>{}),await a.TLSHandshake(e.keyPair.privateKey,[e.certificate,this.CAroot.certificate]);const{request:t,expectsContinue:s}=await g.parseHttpRequest(a.serverEnd.upstream.readable,this.host,"https");if(s){const i=a.serverEnd.downstream.writable.getWriter();await i.write(new TextEncoder().encode(`HTTP/1.1 100 Continue\r
\r
`)),i.releaseLock()}try{await g.fetchRawResponseBytes(t,this.corsProxyUrl).pipeTo(a.serverEnd.downstream.writable)}catch{}}async fetchOverHTTP(){const{request:e,expectsContinue:a}=await g.parseHttpRequest(this.clientUpstream.readable,this.host,"http");if(a){const t=this.clientDownstream.writable.getWriter();await t.write(new TextEncoder().encode(`HTTP/1.1 100 Continue\r
\r
`)),t.releaseLock()}try{await g.fetchRawResponseBytes(e,this.corsProxyUrl).pipeTo(this.clientDownstream.writable)}catch{}}close(){this.emit("message",{data:new Uint8Array(0)}),this.readyState=this.CLOSING,this.emit("close"),this.readyState=this.CLOSED}}const pt=["GET","POST","HEAD","PATCH","OPTIONS","DELETE","PUT","TRACE"];function yt(r,e){if(e.length<8)return!1;if(r===443&&e[0]===d.Handshake&&e[1]===3&&e[2]>=1&&e[2]<=3)return"tls";const a=new TextDecoder("latin1",{fatal:!0}).decode(e);return pt.some(t=>a.startsWith(t+" "))?"http":"other"}class g{static fetchRawResponseBytes(e,a){return new ReadableStream({async start(t){var s;let i;try{i=await F$1(e,void 0,a)}catch(L){t.enqueue(new TextEncoder().encode(`HTTP/1.1 400 Bad Request\r
Content-Length: 0\r
\r
`)),t.error(L);return}t.enqueue(g.headersAsBytes(i));const $=(s=i.body)==null?void 0:s.getReader();if(!$){t.close();return}const C=new TextEncoder;for(;;){const{done:L,value:H}=await $.read();if(H&&(t.enqueue(C.encode(`${H.length.toString(16)}\r
`)),t.enqueue(H),t.enqueue(C.encode(`\r
`))),L){t.enqueue(C.encode(`0\r
\r
`)),t.close();return}}}})}static headersAsBytes(e){const a=`HTTP/1.1 ${e.status} ${e.statusText}`,t={};e.headers.forEach(($,C)=>{t[C.toLowerCase()]=$}),delete t["content-length"],delete t["content-encoding"],t["transfer-encoding"]="chunked";const s=[];for(const[$,C]of Object.entries(t))s.push(`${$}: ${C}`);const i=[a,...s].join(`\r
`)+`\r
\r
`;return new TextEncoder().encode(i)}static async parseHttpRequest(e,a,t){let s=new Uint8Array(0),i=!1,$=-1;const C=e.getReader();for(;$===-1;){const{done:Oe,value:je}=await C.read();if(Oe){i=!0;break}s=D$2([s,je]),$=mt(s,new Uint8Array([13,10,13,10]))}C.releaseLock();const L=s.slice(0,$),H=g.parseRequestHeaders(L),N=g.expectsContinue(H.headers),Y=H.headers.get("Transfer-Encoding")!==null?"chunked":"content-length",pe=H.headers.get("Content-Length")!==null?parseInt(H.headers.get("Content-Length"),10):void 0,de=s.slice($+4);let fe;if(H.method!=="GET"&&H.method!=="HEAD"){const Oe=e.getReader();let je=de.length,qe=de.slice(-6);const Qe=new TextEncoder().encode(`0\r
\r
`);fe=new ReadableStream({async start(Je){de.length>0&&Je.enqueue(de);const tr=Y==="content-length"&&pe!==void 0&&je>=pe;(i||tr)&&Je.close()},async pull(Je){const{done:tr,value:Be}=await Oe.read();if(je+=Be?.length||0,Be&&(Je.enqueue(Be),qe=D$2([qe,Be||new Uint8Array]).slice(-5)),tr||Y==="content-length"&&pe!==void 0&&je>=pe||Y==="chunked"&&qe.every((Ge,sr)=>Ge===Qe[sr])){Je.close();return}}}),Y==="chunked"&&(fe=fe.pipeThrough(new Et))}const Ne=H.headers.get("Host")??a,$e=new URL(H.path,t+"://"+Ne),Ae=g.normalizeRequestHeadersForFetch(H.headers);return{request:new Request($e.toString(),{method:H.method,headers:Ae,body:fe,duplex:fe?"half":void 0}),expectsContinue:N}}static parseRequestHeaders(e){const a=new TextDecoder().decode(e),t=a.split(`
`)[0],[s,i]=t.split(" "),$=new Headers;for(const C of a.split(`\r
`).slice(1)){if(C==="")break;const L=C.indexOf(":");if(L===-1)continue;const H=C.slice(0,L).trim(),N=C.slice(L+1).trimStart();H!==""&&$.set(H,N)}return{method:s,path:i,headers:$}}static expectsContinue(e){var a;return((a=e.get("Expect"))==null?void 0:a.toLowerCase())==="100-continue"}static normalizeRequestHeadersForFetch(e){const a=new Headers(e);for(const t of["Connection","Content-Length","Expect","Host","Keep-Alive","Proxy-Authenticate","Proxy-Authorization","TE","Trailer","Transfer-Encoding","Upgrade","User-Agent"])a.delete(t);return a}}function mt(r,e){const a=r.length,t=e.length,s=a-t;for(let i=0;i<=s;i++){let $=!0;for(let C=0;C<t;C++)if(r[i+C]!==e[C]){$=!1;break}if($)return i}return-1}async function Lt(r=LatestSupportedPHPVersion){switch(r){case"8.5":return(await Promise.resolve().then(function(){return vacio$1})).getIntlExtensionPath();case"8.4":return(await Promise.resolve().then(function(){return vacio$1})).getIntlExtensionPath();case"8.3":return(await import("./web-8-3-BXT3_A4G.js")).getIntlExtensionPath();case"8.2":return(await Promise.resolve().then(function(){return vacio$1})).getIntlExtensionPath();case"8.1":return(await Promise.resolve().then(function(){return vacio$1})).getIntlExtensionPath();case"8.0":return(await Promise.resolve().then(function(){return vacio$1})).getIntlExtensionPath();case"7.4":return(await Promise.resolve().then(function(){return vacio$1})).getIntlExtensionPath()}throw new Error(`Unsupported PHP version ${r}`)}async function gt(r,e,a,t=[]){if(!t.length)return a;const s=await Promise.all(t.map(i=>It(r,e,i)));return withResolvedPHPExtensions(a,s)}async function It(r,e,a){if(isLegacyPHPVersion(r))throw new Error(`Extensions are not available for legacy PHP ${r}.`);if(typeof a=="object"&&"source"in a){if(e==="asyncify")throw new Error("External PHP extensions require JSPI. Asyncify is only supported for PHP.wasm bundled extensions.");return await resolvePHPExtension({...a,phpVersion:r})}const t=typeof a=="string"?a:a.name;if(t!=="intl")throw new Error(`Unknown bundled PHP web extension: ${String(t)}.`);const s=R(fetch),i=await Lt(r),$=(await Promise.resolve().then(function(){return vacio$1})).default,[C,L]=await Promise.all([i,$].map(async H=>{const N=await s(H);if(!N.ok)throw new Error(`Failed to fetch bundled PHP web extension asset: ${N.url||H} (${N.status} ${N.statusText}).`);return await N.arrayBuffer()}));return await resolvePHPExtension({source:{format:"so",name:"intl",bytes:new Uint8Array(C)},phpVersion:r,env:{ICU_DATA:"/internal/shared"},extraFiles:{files:{"/internal/shared/icudt74l.dat":new Uint8Array(L)}}})}const Kt=()=>({websocket:{decorator:r=>class extends r{constructor(){try{super()}catch{}}send(){return null}}}});async function zt(r,e={}){var a;"setImmediate"in globalThis||(globalThis.setImmediate=H=>setTimeout(H,0));const t=await jspi()?"jspi":"asyncify";let s={...Kt(),...e.emscriptenOptions||{},phpWasmAsyncMode:t};e.tcpOverFetch&&(s=Tt(s,e.tcpOverFetch));const i=isLegacyPHPVersion(r),$=[...e.extensions??[]];if(e.withIntl&&!Dt($,"intl")&&$.push("intl"),i){const H=await s,N=H.preRun||[];s={...H,preRun:[...N,createLegacyPhpIniPreRunStep()]}}if(i&&$.length)throw new Error(`Extensions are not available for legacy PHP ${r}.`);i||(s=gt(r,t,await s,$));const[C,L]=await Promise.all([nt(r,t),s]);return(a=e.onPhpLoaderModuleLoaded)==null||a.call(e,C),await loadPHPRuntime(C,L)}function Dt(r,e){return r.some(a=>typeof a=="string"?a===e:!("source"in a)&&a.name===e)}var esquema=`-- RigelTrace · esquema de la DEMO EN VIVO en SQLite.
-- Es el resultado final de sql/10_esquema.sql + 30 + 40 + 50 + 60 (MySQL), escrito para SQLite:
--   * AUTO_INCREMENT -> INTEGER PRIMARY KEY AUTOINCREMENT, ENUM -> CHECK, KEY -> CREATE INDEX
--   * CURRENT_TIMESTAMP de SQLite es UTC; MySQL guarda la hora del servidor: se usa datetime('now','localtime')
--   * ON UPDATE CURRENT_TIMESTAMP se reproduce con triggers

CREATE TABLE cuentas (
  cuenta         TEXT    NOT NULL PRIMARY KEY,
  nombre         TEXT    NOT NULL,
  paquete        TEXT    NULL,
  llave_hash     TEXT    NULL,
  activa         INTEGER NOT NULL DEFAULT 1,
  captura_activa INTEGER NOT NULL DEFAULT 1,
  creada         TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE errores (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  cuenta            TEXT    NOT NULL REFERENCES cuentas (cuenta),
  subcuenta         TEXT    NOT NULL DEFAULT '',
  fecha_servidor    TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  fecha_dispositivo TEXT    NULL,
  usuario           TEXT    NULL,
  tipo              TEXT    NOT NULL,
  origen            TEXT    NULL,
  excepcion         TEXT    NULL,
  mensaje           TEXT    NULL,
  stacktrace        TEXT    NULL,
  huella            TEXT    NULL,
  pantalla          TEXT    NULL,
  breadcrumbs       TEXT    NULL,
  app_version       TEXT    NULL,
  android           TEXT    NULL,
  sdk               INTEGER NULL,
  fabricante        TEXT    NULL,
  modelo            TEXT    NULL,
  memoria_libre_mb  INTEGER NULL,
  memoria_baja      INTEGER NULL,
  heap_usado_mb     INTEGER NULL,
  heap_max_mb       INTEGER NULL,
  red               TEXT    NULL,
  bateria           INTEGER NULL,
  contexto          TEXT    NULL
);
CREATE INDEX idx_cuenta_huella    ON errores (cuenta, huella, fecha_servidor);
CREATE INDEX idx_cuenta_fecha     ON errores (cuenta, fecha_servidor);
CREATE INDEX idx_cuenta_usuario   ON errores (cuenta, usuario);
CREATE INDEX idx_cuenta_tipo      ON errores (cuenta, tipo);
CREATE INDEX idx_cuenta_subcuenta ON errores (cuenta, subcuenta, fecha_servidor);

CREATE TABLE panel_usuarios (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario        TEXT    NOT NULL UNIQUE,
  nombre         TEXT    NULL,
  clave_hash     TEXT    NOT NULL,
  rol            TEXT    NOT NULL DEFAULT 'lector' CHECK (rol IN ('admin','editor','lector')),
  activo         INTEGER NOT NULL DEFAULT 1,
  creado         TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  ultimo_ingreso TEXT    NULL
);

CREATE TABLE panel_permisos (
  usuario_id INTEGER NOT NULL REFERENCES panel_usuarios (id) ON DELETE CASCADE,
  cuenta     TEXT    NOT NULL REFERENCES cuentas (cuenta) ON DELETE CASCADE,
  PRIMARY KEY (usuario_id, cuenta)
);

CREATE TABLE error_estados (
  cuenta              TEXT    NOT NULL REFERENCES cuentas (cuenta) ON DELETE CASCADE,
  huella              TEXT    NOT NULL,
  estado              TEXT    NOT NULL DEFAULT 'nuevo' CHECK (estado IN ('nuevo','en_revision','resuelto','ignorado')),
  resuelto_en_version TEXT    NULL,
  responsable_id      INTEGER NULL REFERENCES panel_usuarios (id) ON DELETE SET NULL,
  responsable         TEXT    NULL,
  nota                TEXT    NULL,
  actualizado_por     TEXT    NULL,
  actualizado         TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  PRIMARY KEY (cuenta, huella)
);
CREATE TRIGGER error_estados_actualizado AFTER UPDATE ON error_estados
  WHEN NEW.actualizado = OLD.actualizado
  BEGIN UPDATE error_estados SET actualizado = datetime('now','localtime') WHERE cuenta = NEW.cuenta AND huella = NEW.huella; END;

CREATE TABLE panel_vistos (
  usuario_id INTEGER NOT NULL REFERENCES panel_usuarios (id) ON DELETE CASCADE,
  cuenta     TEXT    NOT NULL REFERENCES cuentas (cuenta) ON DELETE CASCADE,
  hasta_id   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (usuario_id, cuenta)
);

CREATE TABLE panel_vistos_extra (
  usuario_id INTEGER NOT NULL REFERENCES panel_usuarios (id) ON DELETE CASCADE,
  error_id   INTEGER NOT NULL REFERENCES errores (id) ON DELETE CASCADE,
  PRIMARY KEY (usuario_id, error_id)
);

CREATE TABLE dispositivos (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  cuenta         TEXT    NOT NULL REFERENCES cuentas (cuenta) ON DELETE CASCADE,
  usuario        TEXT    NOT NULL,
  fabricante     TEXT    NOT NULL DEFAULT '',
  modelo         TEXT    NOT NULL DEFAULT '',
  android        TEXT    NULL,
  app_version    TEXT    NULL,
  primer_ingreso TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  ultimo_ingreso TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  UNIQUE (cuenta, usuario, fabricante, modelo)
);
CREATE INDEX idx_disp_version ON dispositivos (cuenta, app_version);

CREATE TABLE panel_tokens (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id  INTEGER NOT NULL REFERENCES panel_usuarios (id) ON DELETE CASCADE,
  nombre      TEXT    NOT NULL,
  prefijo     TEXT    NOT NULL,
  token_hash  TEXT    NOT NULL UNIQUE,
  escritura   INTEGER NOT NULL DEFAULT 0,
  creado      TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
  expira      TEXT    NULL,
  ultimo_uso  TEXT    NULL,
  revocado    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_token_usuario ON panel_tokens (usuario_id);
`,dataSource=`<?php
/**
 * RigelTrace - DataSource de la DEMO EN VIVO (reemplaza a web/DataSource.php solo dentro de la demo).
 *
 * En el navegador no hay MySQL: la demo corre con PHP 8.3 compilado a WebAssembly y una base SQLite.
 * Esta clase tiene la MISMA interfaz que la original (select, insert, execute, update, delete, getRecordCount...),
 * así que el resto del panel y el receptor corren sin tocarse. Cada consulta pasa por rt_dialecto(), que traduce
 * al vuelo lo propio de MySQL que usa el proyecto (SHOW COLUMNS, ON DUPLICATE KEY UPDATE, GROUP_CONCAT ... SEPARATOR,
 * NOW() - INTERVAL n DAY, INSERT IGNORE...). Lo que SQLite no tiene (NOW, CURDATE, DATEDIFF, CONCAT) se registra
 * como funciones escritas en PHP.
 *
 * Los errores se lanzan como \\mysqli_sql_exception, igual que con mysqli_report(STRICT), porque el código los atrapa así.
 */
namespace {
    if (!class_exists('mysqli_sql_exception')) {
        class mysqli_sql_exception extends \\RuntimeException {}
    }
    if (!function_exists('mysqli_report')) {
        function mysqli_report($flags) { return true; }
    }
    if (!defined('MYSQLI_REPORT_ERROR')) { define('MYSQLI_REPORT_ERROR', 1); }
    if (!defined('MYSQLI_REPORT_STRICT')) { define('MYSQLI_REPORT_STRICT', 2); }

    /** Traduce una consulta MySQL del proyecto a SQLite. */
    function rt_dialecto($sql)
    {
        // SHOW COLUMNS FROM t LIKE 'c'  /  SHOW TABLES LIKE 't'
        $sql = preg_replace("/^\\s*SHOW\\s+COLUMNS\\s+FROM\\s+(\\w+)\\s+LIKE\\s+'(\\w+)'\\s*$/i",
            "SELECT name AS Field FROM pragma_table_info('$1') WHERE name = '$2'", $sql);
        $sql = preg_replace("/^\\s*SHOW\\s+TABLES\\s+LIKE\\s+'(\\w+)'\\s*$/i",
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name = '$1'", $sql);
        // INSERT IGNORE -> INSERT OR IGNORE
        $sql = preg_replace('/\\bINSERT\\s+IGNORE\\b/i', 'INSERT OR IGNORE', $sql);
        // ON DUPLICATE KEY UPDATE a = VALUES(a) -> ON CONFLICT DO UPDATE SET a = excluded.a
        if (preg_match('/\\bON\\s+DUPLICATE\\s+KEY\\s+UPDATE\\b/i', $sql)) {
            $sql = preg_replace('/\\bON\\s+DUPLICATE\\s+KEY\\s+UPDATE\\b/i', 'ON CONFLICT DO UPDATE SET', $sql);
            $sql = preg_replace('/\\bVALUES\\((\\w+)\\)/i', 'excluded.$1', $sql);
        }
        // GROUP_CONCAT(DISTINCT x ORDER BY y SEPARATOR '||') -> rt_lista(x)  (distintos, ordenados, unidos con ||)
        $sql = preg_replace("/GROUP_CONCAT\\(\\s*DISTINCT\\s+(.+?)\\s+ORDER\\s+BY\\s+\\w+\\s+SEPARATOR\\s+'\\|\\|'\\s*\\)/i", 'rt_lista($1)', $sql);
        // X - INTERVAL n UNIDAD  /  DATE_ADD(X, INTERVAL n UNIDAD)
        $sql = preg_replace('/DATE_ADD\\(\\s*(NOW\\(\\)|CURDATE\\(\\))\\s*,\\s*INTERVAL\\s+(\\d+|\\?)\\s+(DAY|HOUR|MINUTE|SECOND)\\s*\\)/i',
            "rt_intervalo($1, $2, '$3')", $sql);
        $sql = preg_replace('/(NOW\\(\\)|CURDATE\\(\\))\\s*-\\s*INTERVAL\\s+(\\d+|\\?)\\s+(DAY|HOUR|MINUTE|SECOND)\\b/i',
            "rt_intervalo($1, -($2), '$3')", $sql);
        return $sql;
    }
}

namespace Phppot {

class DataSource
{
    /** @var \\PDO */
    private $conn;

    private static function cfg($clave)
    {
        static $cfg = null;
        if ($cfg === null) {
            $ruta = __DIR__ . '/config.local.php';
            $cfg = file_exists($ruta) ? require $ruta : array();
        }
        return isset($cfg[$clave]) ? $cfg[$clave] : '';
    }

    function __construct()
    {
        $this->conn = $this->getConnection();
    }

    public function getConnection()
    {
        static $pdo = null; // una conexión por petición
        if ($pdo !== null) {
            return $pdo;
        }
        $zona = self::cfg('zona');
        if ($zona !== '') {
            @date_default_timezone_set($zona);
        }
        $pdo = new \\PDO('sqlite:' . self::cfg('sqlite'), null, null, array(\\PDO::ATTR_ERRMODE => \\PDO::ERRMODE_EXCEPTION));
        $pdo->exec('PRAGMA foreign_keys = ON');
        $pdo->sqliteCreateFunction('NOW', function () { return date('Y-m-d H:i:s'); }, 0);
        $pdo->sqliteCreateFunction('CURDATE', function () { return date('Y-m-d'); }, 0);
        $pdo->sqliteCreateFunction('DATEDIFF', function ($a, $b) {
            if ($a === null || $b === null) return null;
            return (int)round((strtotime(substr($a, 0, 10)) - strtotime(substr($b, 0, 10))) / 86400);
        }, 2);
        $pdo->sqliteCreateFunction('CONCAT', function () {
            $partes = func_get_args();
            foreach ($partes as $p) { if ($p === null) return null; }
            return implode('', $partes);
        }, -1);
        $pdo->sqliteCreateFunction('rt_intervalo', function ($base, $n, $unidad) {
            $t = strtotime($base) + (int)$n * array('DAY' => 86400, 'HOUR' => 3600, 'MINUTE' => 60, 'SECOND' => 1)[strtoupper($unidad)];
            return strlen($base) <= 10 ? date('Y-m-d', $t) . ' 00:00:00' : date('Y-m-d H:i:s', $t);
        }, 3);
        $pdo->sqliteCreateAggregate('rt_lista', function ($ctx, $fila, $valor) {
            if (!is_array($ctx)) $ctx = array();
            if ($valor !== null) $ctx[(string)$valor] = true;
            return $ctx;
        }, function ($ctx) {
            if (!is_array($ctx) || !$ctx) return null;
            $v = array_keys($ctx);
            sort($v, SORT_STRING);
            return implode('||', $v);
        }, 1);
        return $pdo;
    }

    /** Prepara y ejecuta; los fallos salen como \\mysqli_sql_exception, igual que con mysqli en modo estricto. */
    private function correr($query, $paramArray = array())
    {
        try {
            $stmt = $this->conn->prepare(rt_dialecto($query));
            $stmt->execute(array_values((array)$paramArray));
            return $stmt;
        } catch (\\PDOException $e) {
            throw new \\mysqli_sql_exception($e->getMessage(), 0, $e);
        }
    }

    public function select($query, $paramType = "", $paramArray = array())
    {
        $filas = $this->correr($query, $paramArray)->fetchAll(\\PDO::FETCH_ASSOC);
        return $filas ? $filas : null;
    }

    public function truncate($query)
    {
        $this->correr(preg_replace('/^\\s*TRUNCATE\\s+(TABLE\\s+)?/i', 'DELETE FROM ', $query));
    }

    public function insert($query, $paramType, $paramArray)
    {
        $this->correr($query, $paramArray);
        return (int)$this->conn->lastInsertId();
    }

    public function delete($query, $paramType = "", $paramArray = array())
    {
        $this->correr($query, $paramArray);
        return true;
    }

    public function execute($query, $paramType = "", $paramArray = array())
    {
        $this->correr($query, $paramArray);
    }

    public function update($query, $paramType = "", $paramArray = array())
    {
        $this->correr($query, $paramArray);
        return true;
    }

    public function bindQueryParams($stmt, $paramType, $paramArray = array())
    {
        // no se usa en la demo: PDO recibe los parámetros en execute()
    }

    public function getRecordCount($query, $paramType = "", $paramArray = array())
    {
        return count($this->correr($query, $paramArray)->fetchAll());
    }
}

}
`;function md5(r){const e=new TextEncoder().encode(r),a=(e.length+8>>6)+1,t=new Uint32Array(a*16);for(let N=0;N<e.length;N++)t[N>>2]|=e[N]<<N%4*8;t[e.length>>2]|=128<<e.length%4*8,t[a*16-2]=e.length*8;const s=Array.from({length:64},(N,Y)=>Math.floor(Math.abs(Math.sin(Y+1))*2**32)>>>0),i=[7,12,17,22,5,9,14,20,4,11,16,23,6,10,15,21];let[$,C,L,H]=[1732584193,4023233417,2562383102,271733878];for(let N=0;N<t.length;N+=16){let[Y,pe,de,fe]=[$,C,L,H];for(let Ne=0;Ne<64;Ne++){const $e=Ne>>4;let Ae,Oe;$e===0?(Ae=pe&de|~pe&fe,Oe=Ne):$e===1?(Ae=fe&pe|~fe&de,Oe=(5*Ne+1)%16):$e===2?(Ae=pe^de^fe,Oe=(3*Ne+5)%16):(Ae=de^(pe|~fe),Oe=7*Ne%16);const je=fe;fe=de,de=pe;const qe=Y+Ae+s[Ne]+t[N+Oe]>>>0,Qe=i[$e*4+Ne%4];pe=pe+(qe<<Qe|qe>>>32-Qe)>>>0,Y=je}$=$+Y>>>0,C=C+pe>>>0,L=L+de>>>0,H=H+fe>>>0}return[$,C,L,H].map(N=>Array.from({length:4},(Y,pe)=>(N>>>pe*8&255).toString(16).padStart(2,"0")).join("")).join("")}const vendedores=(r,e)=>Array.from({length:e},(a,t)=>`${r}${String(t+1).padStart(2,"0")}`),CUENTAS=[{cuenta:"ventas",nombre:"App de ventas",paquete:"com.ejemplo.app.ventas",usuarios:vendedores("vendedor",18),versiones:["3.8.1 (381)","3.9.0 (390)","3.9.0 (390)","3.9.2 (392)"]},{cuenta:"pedidos",nombre:"App de pedidos",paquete:"com.ejemplo.app.pedidos",usuarios:vendedores("repartidor",10),versiones:["2.4.0 (240)","2.5.1 (251)","2.5.1 (251)"]},{cuenta:"visitas",nombre:"App de visitas",paquete:"com.ejemplo.app.visitas",usuarios:vendedores("promotor",14),versiones:["5.1.3 (513)","5.2.0 (520)"]}],EQUIPOS=[{marca:"samsung",fabricante:"samsung",modelo:"SM-A245M",android:"14",sdk:34,ram:4096,res:"1080x2340",dpi:450},{marca:"samsung",fabricante:"samsung",modelo:"SM-A055M",android:"14",sdk:34,ram:4096,res:"720x1600",dpi:300},{marca:"xiaomi",fabricante:"Xiaomi",modelo:"23021RAAEG",android:"13",sdk:33,ram:4096,res:"1080x2400",dpi:440},{marca:"xiaomi",fabricante:"Xiaomi",modelo:"23053RN02L",android:"13",sdk:33,ram:3072,res:"720x1650",dpi:320},{marca:"motorola",fabricante:"motorola",modelo:"moto g54 5G",android:"14",sdk:34,ram:8192,res:"1080x2400",dpi:400},{marca:"honor",fabricante:"HONOR",modelo:"VNE-LX3",android:"12",sdk:31,ram:4096,res:"1080x2388",dpi:480},{marca:"zte",fabricante:"ZTE",modelo:"ZTE 8050",android:"11",sdk:30,ram:2048,res:"720x1600",dpi:320},{marca:"tecno",fabricante:"TECNO",modelo:"TECNO KI5q",android:"12",sdk:31,ram:3072,res:"720x1612",dpi:320}],pila=(r,e,a)=>`${r}
${e.map(t=>`	at ${t}`).join(`
`)}`,ERRORES=[{id:"npe-carrito",cuenta:"ventas",tipo:"CRASH",origen:"Hilo principal (main)",excepcion:"java.lang.NullPointerException",mensaje:"Attempt to invoke virtual method 'double com.ejemplo.app.ventas.modelo.Producto.getPrecio()' on a null object reference",lineas:["com.ejemplo.app.ventas.pedido.CarritoActivity.calcularTotal(CarritoActivity.java:214)","com.ejemplo.app.ventas.pedido.CarritoActivity.onResume(CarritoActivity.java:96)","android.app.Instrumentation.callActivityOnResume(Instrumentation.java:1531)","android.app.Activity.performResume(Activity.java:8422)","android.app.ActivityThread.performResumeActivity(ActivityThread.java:4793)"],pantalla:"CarritoActivity",migas:["Abre ClientesActivity","Elige cliente 10482","Abre CatalogoActivity","Agrega producto 7731","App en segundo plano","Vuelve a la app","Abre CarritoActivity"],desde:21,hasta:6,porDia:3,versiones:["3.9.0 (390)"],estado:{estado:"resuelto",version:"3.9.2 (392)",responsable:"editor",nota:"El carrito se restauraba sin productos cuando Android cerraba la app en segundo plano. Se recarga desde la base local en onResume.",por:"editor"}},{id:"timeout-sync",cuenta:"ventas",tipo:"CAPTURADO",origen:"SincronizadorPedidos.subir:142",excepcion:"java.net.SocketTimeoutException",mensaje:"timeout (subiendo 37 pedidos)",lineas:["okhttp3.internal.http2.Http2Stream$StreamTimeout.newTimeoutException(Http2Stream.kt:675)","com.ejemplo.app.ventas.sync.SincronizadorPedidos.subir(SincronizadorPedidos.java:142)","com.ejemplo.app.ventas.sync.SyncWorker.doWork(SyncWorker.java:58)"],pantalla:"MenuActivity",migas:["Abre MenuActivity","Toca Sincronizar","Sube 37 pedidos"],desde:29,hasta:0,porDia:2.5,red:["MOBILE","MOBILE","WIFI"],estado:{estado:"en_revision",responsable:"editor",nota:"Pasa con lotes grandes y datos móviles. Probar subir de 10 en 10.",por:"editor"}},{id:"anr-catalogo",cuenta:"ventas",tipo:"ANR",origen:"Congelamiento detectado en vivo",excepcion:"ANR_VIGILANTE",mensaje:"La pantalla no respondio por mas de 5 s",detalle:`El hilo principal (pantalla) llevaba 5300 ms sin responder.
Pantalla: CatalogoActivity

Donde estaba atascado (pila del hilo principal):
    at android.graphics.BitmapFactory.nativeDecodeStream(Native Method)
    at android.graphics.BitmapFactory.decodeStream(BitmapFactory.java:790)
    at com.ejemplo.app.ventas.catalogo.FotoProducto.cargar(FotoProducto.java:41)
    at com.ejemplo.app.ventas.catalogo.CatalogoAdapter.onBindViewHolder(CatalogoAdapter.java:77)
    at androidx.recyclerview.widget.RecyclerView$Adapter.bindViewHolder(RecyclerView.java:7254)`,pantalla:"CatalogoActivity",migas:["Abre CatalogoActivity",'Busca "galletas"',"Desliza la lista"],desde:14,hasta:0,porDia:1.5,equipos:["zte","tecno","xiaomi"]},{id:"salida-memoria",cuenta:"ventas",tipo:"SALIDA",origen:"Cierre anterior: POCA MEMORIA (el sistema la cerro)",excepcion:"SALIDA",mensaje:"La app se cerro por: POCA MEMORIA (el sistema la cerro)",detalle:`Motivo: POCA MEMORIA (el sistema la cerro)
Proceso que se cerro: com.ejemplo.app.ventas
Ahorro de bateria: desactivado
Importancia del proceso: 100 (100=app a la vista, 125=servicio en primer plano, 200=visible, 400=en segundo plano)
Memoria PSS: 512340 KB, RSS: 601220 KB`,pantalla:"FotoExhibicionActivity",migas:["Abre FotoExhibicionActivity","Toma foto 1","Toma foto 2","Toma foto 3"],desde:25,hasta:1,porDia:1,equipos:["zte","tecno"],estado:{estado:"ignorado",nota:"Equipos de 2 GB de RAM: el sistema cierra la app al tomar varias fotos. Se recomienda otro equipo.",por:"admin"}},{id:"fragment-clientes",cuenta:"ventas",tipo:"CRASH",origen:"Hilo principal (main)",excepcion:"java.lang.IllegalStateException",mensaje:"Fragment ClientesFragment{4f1a2c} not attached to a context.",lineas:["androidx.fragment.app.Fragment.requireContext(Fragment.java:972)","com.ejemplo.app.ventas.clientes.ClientesFragment.mostrarLista(ClientesFragment.java:188)","com.ejemplo.app.ventas.clientes.ClientesFragment.lambda$cargar$2(ClientesFragment.java:121)","android.os.Handler.handleCallback(Handler.java:942)"],pantalla:"ClientesFragment",migas:["Abre MenuActivity","Abre Clientes","Vuelve atrás"],desde:9,hasta:0,porDia:2,versiones:["3.9.2 (392)"]},{id:"json-precios",cuenta:"pedidos",tipo:"CAPTURADO",origen:"ActualizadorPrecios.procesar:88",excepcion:"org.json.JSONException",mensaje:"No value for precio_unitario",lineas:["org.json.JSONObject.get(JSONObject.java:398)","org.json.JSONObject.getDouble(JSONObject.java:461)","com.ejemplo.app.pedidos.precios.ActualizadorPrecios.procesar(ActualizadorPrecios.java:88)","com.ejemplo.app.pedidos.precios.ActualizadorPrecios.onResponse(ActualizadorPrecios.java:54)"],pantalla:"RutaActivity",migas:["Abre RutaActivity","Actualiza precios"],desde:4,hasta:0,porDia:6},{id:"sqlite-locked",cuenta:"pedidos",tipo:"CAPTURADO",origen:"EntregaRepositorio.guardar:203",excepcion:"android.database.sqlite.SQLiteDatabaseLockedException",mensaje:"database is locked (code 5 SQLITE_BUSY)",lineas:["android.database.sqlite.SQLiteConnection.nativeExecuteForChangedRowCount(Native Method)","android.database.sqlite.SQLiteDatabase.insertWithOnConflict(SQLiteDatabase.java:1650)","com.ejemplo.app.pedidos.datos.EntregaRepositorio.guardar(EntregaRepositorio.java:203)","com.ejemplo.app.pedidos.entrega.FirmaActivity.confirmar(FirmaActivity.java:131)"],pantalla:"FirmaActivity",migas:["Abre EntregaActivity","Abre FirmaActivity","Firma el cliente","Toca Confirmar"],desde:18,hasta:2,porDia:1.5,estado:{estado:"en_revision",responsable:"admin",nota:"Coincide con la sincronización automática. Revisar que use la misma conexión.",por:"admin"}},{id:"oom-firma",cuenta:"pedidos",tipo:"CRASH",origen:"Hilo principal (main)",excepcion:"java.lang.OutOfMemoryError",mensaje:"Failed to allocate a 28311564 byte allocation with 8388608 free bytes and 12MB until OOM",lineas:["android.graphics.Bitmap.nativeCreate(Native Method)","android.graphics.Bitmap.createBitmap(Bitmap.java:1113)","com.ejemplo.app.pedidos.entrega.FotoEntrega.comprimir(FotoEntrega.java:66)","com.ejemplo.app.pedidos.entrega.EntregaActivity.onActivityResult(EntregaActivity.java:245)"],pantalla:"EntregaActivity",migas:["Abre EntregaActivity","Toma foto de la entrega"],desde:27,hasta:12,porDia:1,versiones:["2.4.0 (240)"],estado:{estado:"resuelto",version:"2.5.1 (251)",responsable:"editor",nota:"La foto se reduce antes de cargarla en memoria (inSampleSize).",por:"editor"}},{id:"host-pedidos",cuenta:"pedidos",tipo:"CAPTURADO",origen:"ClienteApi.enviar:77",excepcion:"java.net.UnknownHostException",mensaje:'Unable to resolve host "api.ejemplo.com": No address associated with hostname',lineas:["java.net.Inet6AddressImpl.lookupHostByName(Inet6AddressImpl.java:156)","com.ejemplo.app.pedidos.red.ClienteApi.enviar(ClienteApi.java:77)"],pantalla:"RutaActivity",migas:["Abre RutaActivity","Envía entrega"],desde:29,hasta:0,porDia:1.2,red:["SIN RED","MOBILE"]},{id:"secur-ubicacion",cuenta:"visitas",tipo:"CRASH",origen:"Hilo principal (main)",excepcion:"java.lang.SecurityException",mensaje:"Starting FGS with type location requires permissions: ACCESS_FINE_LOCATION",lineas:["android.app.Service.startForeground(Service.java:775)","com.ejemplo.app.visitas.ubicacion.LocationService.onStartCommand(LocationService.java:64)","android.app.ActivityThread.handleServiceArgs(ActivityThread.java:4983)"],pantalla:"InicioActivity",migas:["Abre InicioActivity","Inicia jornada"],desde:11,hasta:3,porDia:2,equipos:["samsung","motorola"],estado:{estado:"resuelto",version:"5.2.0 (520)",responsable:"editor",nota:"Android 14 exige el permiso antes de iniciar el servicio de ubicación. Se pide al iniciar la jornada.",por:"editor"},versiones:["5.1.3 (513)"]},{id:"senal-location",cuenta:"visitas",tipo:"SALIDA",origen:"Cierre anterior (proceso secundario): SENAL (el sistema/fabricante la cerro)",excepcion:"SALIDA",mensaje:"El proceso secundario com.ejemplo.app.visitas:location se cerro por: SENAL (el sistema/fabricante la cerro)",detalle:`Motivo: SENAL (el sistema/fabricante la cerro)
Proceso que se cerro: com.ejemplo.app.visitas:location  <- es un PROCESO SECUNDARIO de la app (servicio), no la pantalla principal
Ahorro de bateria: ACTIVADO
Importancia del proceso: 125 (100=app a la vista, 125=servicio en primer plano, 200=visible, 400=en segundo plano)`,pantalla:"VisitaActivity",migas:["Abre VisitaActivity","Pantalla apagada"],desde:29,hasta:0,porDia:2,equipos:["honor","xiaomi","zte"]},{id:"cast-encuesta",cuenta:"visitas",tipo:"CRASH",origen:"Hilo principal (main)",excepcion:"java.lang.ClassCastException",mensaje:"android.widget.Spinner cannot be cast to android.widget.EditText",lineas:["com.ejemplo.app.visitas.encuesta.EncuestaActivity.leerRespuestas(EncuestaActivity.java:312)","com.ejemplo.app.visitas.encuesta.EncuestaActivity.guardar(EncuestaActivity.java:280)","android.view.View.performClick(View.java:7659)"],pantalla:"EncuestaActivity",migas:["Abre VisitaActivity","Abre EncuestaActivity","Responde 6 preguntas","Toca Guardar"],desde:2,hasta:0,porDia:4,versiones:["5.2.0 (520)"]},{id:"teclado",cuenta:"visitas",tipo:"TECLADO",origen:"Diagnostico del teclado",excepcion:"TECLADO_NO_APARECE",mensaje:"El teclado no se mostro tras tocar el campo Observaciones",detalle:`Campo: Observaciones (EditText)
Teclado del sistema: com.google.android.inputmethod.latin
Foco: si
Ventana con foco: si
Intentos: 3`,pantalla:"EncuestaActivity",migas:["Abre EncuestaActivity","Toca Observaciones","Toca Observaciones","Toca Observaciones"],desde:16,hasta:5,porDia:.6,equipos:["xiaomi"]}];function reporte(r,e,{usuario:a="",equipo:t=EQUIPOS[0],version:s=e.versiones.at(-1),cuando:i=new Date,azar:$=Math.random,huellaSola:C=!1}={}){const L=r.detalle??pila(r.excepcion+(r.mensaje?": "+r.mensaje:""),r.lineas),H=r.lineas?md5(r.excepcion+r.lineas.slice(0,4).map(Ne=>"|"+Ne.replace(/\((\w+)\.java:(\d+)\)$/,":$2").replace(/\(.*\)$/,"")).join("")):md5(`${r.tipo}|${r.origen}|${r.excepcion}|${r.mensaje}`);if(C)return{huella:H};const N=Ne=>Ne.toTimeString().slice(0,8),Y=r.migas.map((Ne,$e)=>`${N(new Date(i.getTime()-(r.migas.length-$e)*2e4))} ${Ne}`).join(`
`)+`
`,pe=Ne=>String(Ne).padStart(2,"0"),de=t.ram<=2048?128:256,fe=Math.round(t.ram*(.05+$()*.3));return{cuenta:e.cuenta,subcuenta:"",tipo:r.tipo,origen:r.origen,excepcion:r.excepcion,mensaje:r.mensaje,stacktrace:L,huella:H,fecha_dispositivo:`${i.getFullYear()}-${pe(i.getMonth()+1)}-${pe(i.getDate())} ${N(i)}`,usuario:a,pantalla:r.pantalla,breadcrumbs:Y,app_version:s,android:t.android,sdk:t.sdk,fabricante:t.fabricante,modelo:t.modelo,memoria_libre_mb:fe,memoria_baja:fe<300?1:0,heap_usado_mb:Math.round(de*(.3+$()*.65)),heap_max_mb:de,red:r.red?r.red[Math.floor($()*r.red.length)]:$()<.7?"MOBILE":"WIFI",bateria:Math.round(8+$()*90),contexto:JSON.stringify({dispositivo:{marca:t.marca,abi:t.ram<=2048?"armeabi-v7a":"arm64-v8a"},sistema:{idioma:"es_EC",zona_horaria:"America/Guayaquil"},pantalla:{resolucion:t.res,densidad_dpi:t.dpi,orientacion:"vertical"},almacenamiento:{libre_mb:Math.round(800+$()*2e4),memoria_total_mb:t.ram},app:{paquete:e.paquete,proceso:r.mensaje?.includes(":location")?e.paquete+":location":e.paquete,en_primer_plano:r.tipo!=="SALIDA",libreria:"1.2.0"}})}}function azarConSemilla(r){let e=r>>>0;return()=>(e=e*1664525+1013904223>>>0)/4294967296}const USUARIOS=[["admin","Andrea Admin","admin",null],["editor","Diego Editor","editor",["ventas","pedidos"]],["lector","Lucía Lectora","lector",["visitas"]]],CLAVE_DEMO="demo123",dosDig=r=>String(r).padStart(2,"0"),fecha=r=>`${r.getFullYear()}-${dosDig(r.getMonth()+1)}-${dosDig(r.getDate())} ${dosDig(r.getHours())}:${dosDig(r.getMinutes())}:${dosDig(r.getSeconds())}`;async function sembrar(r){const e=azarConSemilla(20261207),a=C=>C[Math.floor(e()*C.length)],t=Date.now(),s=[];for(const C of ERRORES){const L=CUENTAS.find(H=>H.cuenta===C.cuenta);for(let H=C.desde;H>=C.hasta;H--){const N=Math.round(C.porDia*(.4+e()*1.2));for(let Y=0;Y<N;Y++){const pe=new Date(t-H*864e5-e()*10*36e5-6e5);pe.getHours()<7&&pe.setHours(7+Math.floor(e()*11));const de=a(C.equipos?EQUIPOS.filter(Ae=>C.equipos.includes(Ae.marca)):EQUIPOS),fe=a(L.usuarios),Ne=a(C.versiones??L.versiones),$e=reporte(C,L,{usuario:fe,equipo:de,version:Ne,cuando:pe,azar:e});s.push({...$e,fecha_servidor:fecha(new Date(pe.getTime()+2e3+e()*6e5))})}}}s.sort((C,L)=>C.fecha_servidor<L.fecha_servidor?-1:1);const i=ERRORES.filter(C=>C.estado).map(C=>({cuenta:C.cuenta,huella:reporte(C,CUENTAS.find(L=>L.cuenta===C.cuenta),{huellaSola:!0}).huella,...C.estado}));r.writeFile("/tmp/semilla.json",JSON.stringify({cuentas:CUENTAS,usuarios:USUARIOS,clave:CLAVE_DEMO,filas:s,estados:i}));const $=await r.run({code:`<?php
    $s = json_decode(file_get_contents('/tmp/semilla.json'), true);
    $pdo = new PDO('sqlite:/datos/rigeltrace.sqlite', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $pdo->beginTransaction();
    foreach ($s['cuentas'] as $c) {
      $pdo->prepare('INSERT INTO cuentas (cuenta, nombre, paquete) VALUES (?, ?, ?)')->execute([$c['cuenta'], $c['nombre'], $c['paquete']]);
    }
    $ids = []; $nombres = [];
    foreach ($s['usuarios'] as $u) {
      $nombres[$u[0]] = $u[1];
      $pdo->prepare('INSERT INTO panel_usuarios (usuario, nombre, clave_hash, rol) VALUES (?, ?, ?, ?)')
          ->execute([$u[0], $u[1], password_hash($s['clave'], PASSWORD_DEFAULT), $u[2]]);
      $ids[$u[0]] = (int)$pdo->lastInsertId();
      foreach ((array)$u[3] as $c) {
        $pdo->prepare('INSERT INTO panel_permisos (usuario_id, cuenta) VALUES (?, ?)')->execute([$ids[$u[0]], $c]);
      }
    }
    $cols = ['cuenta','subcuenta','fecha_servidor','fecha_dispositivo','usuario','tipo','origen','excepcion','mensaje','stacktrace',
             'huella','pantalla','breadcrumbs','app_version','android','sdk','fabricante','modelo','memoria_libre_mb','memoria_baja',
             'heap_usado_mb','heap_max_mb','red','bateria','contexto'];
    $ins = $pdo->prepare('INSERT INTO errores (' . implode(',', $cols) . ') VALUES (' . implode(',', array_fill(0, count($cols), '?')) . ')');
    $disp = $pdo->prepare('INSERT INTO dispositivos (cuenta, usuario, fabricante, modelo, android, app_version, primer_ingreso, ultimo_ingreso) ' .
      'VALUES (?,?,?,?,?,?,?,?) ON CONFLICT DO UPDATE SET android = excluded.android, app_version = excluded.app_version, ultimo_ingreso = excluded.ultimo_ingreso');
    foreach ($s['filas'] as $f) {
      $ins->execute(array_map(function ($c) use ($f) { return isset($f[$c]) ? $f[$c] : null; }, $cols));
      $disp->execute([$f['cuenta'], $f['usuario'], $f['fabricante'], $f['modelo'], $f['android'], $f['app_version'], $f['fecha_servidor'], $f['fecha_servidor']]);
    }
    foreach ($s['estados'] as $e) {
      $pdo->prepare('INSERT INTO error_estados (cuenta, huella, estado, resuelto_en_version, responsable_id, responsable, nota, actualizado_por) VALUES (?,?,?,?,?,?,?,?)')
          ->execute([$e['cuenta'], $e['huella'], $e['estado'], $e['version'] ?? null, isset($e['responsable']) ? $ids[$e['responsable']] : null,
                     isset($e['responsable']) ? $nombres[$e['responsable']] : null, $e['nota'] ?? null, $e['por'] ?? 'admin']);
    }
    $pdo->commit();
    echo count($s['filas']);`});if($.errors)throw new Error($.errors);console.info(`[demo] ${$.text} reportes de ejemplo`)}const VERSION_DATOS=1,IDB="rigeltrace-demo",fuentes=Object.assign({"../../api/config.php":__vite_glob_0_0,"../../api/insert_error_app.php":__vite_glob_0_1,"../../web/ajustes.php":__vite_glob_0_2,"../../web/auth.php":__vite_glob_0_3,"../../web/cuenta.php":__vite_glob_0_4,"../../web/errores_app.php":__vite_glob_0_5,"../../web/ficha.php":__vite_glob_0_6,"../../web/graficos.php":__vite_glob_0_7,"../../web/guia.php":__vite_glob_0_8,"../../web/layout.php":__vite_glob_0_9,"../../web/login.php":__vite_glob_0_10,"../../web/logout.php":__vite_glob_0_11,"../../web/panel.js":__vite_glob_0_12,"../../web/resumen.php":__vite_glob_0_13,"../../web/style.css":__vite_glob_0_14,"../../web/usuarios.php":__vite_glob_0_15});let php,handler,cola=Promise.resolve(),guardado;const avisar=r=>self.postMessage({tipo:"progreso",texto:r});function abrir(){return new Promise((r,e)=>{const a=indexedDB.open(IDB,1);a.onupgradeneeded=()=>a.result.createObjectStore("estado"),a.onsuccess=()=>r(a.result),a.onerror=()=>e(a.error)})}async function leerGuardado(){const r=await abrir();try{return await new Promise((e,a)=>{const t=r.transaction("estado").objectStore("estado").get("datos");t.onsuccess=()=>e(t.result),t.onerror=()=>a(t.error)})}finally{r.close()}}async function escribirGuardado(r){const e=await abrir();try{await new Promise((a,t)=>{const s=e.transaction("estado","readwrite");s.objectStore("estado").put(r,"datos"),s.oncomplete=()=>a(),s.onerror=()=>t(s.error)})}finally{e.close()}}function guardar(){const r={};for(const e of php.listFiles("/datos"))r["/datos/"+e]=php.readFileAsBuffer("/datos/"+e);return escribirGuardado({version:VERSION_DATOS,archivos:r})}function programarGuardado(){clearTimeout(guardado),guardado=setTimeout(()=>{cola=cola.then(guardar).catch(r=>console.error("[demo] no se pudo guardar",r))},400)}function crearDirs(r){let e="";for(const a of r.split("/").filter(Boolean))e+="/"+a,php.fileExists(e)||php.mkdir(e)}async function iniciar(r){avisar("Descargando PHP 8.3 compilado a WebAssembly…"),php=new PHP(await zt("8.3",{emscriptenOptions:{processId:1}})),avisar("Copiando el panel PHP al disco virtual…");for(const[a,t]of Object.entries(fuentes)){const s="/app/"+a.replace(/^(\.\.\/)+/,"");crearDirs(s.slice(0,s.lastIndexOf("/"))),php.writeFile(s,t)}php.writeFile("/app/web/DataSource.php",dataSource),php.writeFile("/app/web/config.local.php",`<?php return array(
    'sqlite' => '/datos/rigeltrace.sqlite',
    'zona' => ${JSON.stringify(r)},
    'usuarios' => array(), // en la demo los usuarios están en la tabla panel_usuarios
  );`),php.writeFile("/app/demo-antes.php","<?php require_once '/app/web/DataSource.php';"),await setPhpIniEntries(php,{auto_prepend_file:"/app/demo-antes.php","date.timezone":r,display_errors:"0",log_errors:"1"}),crearDirs("/datos"),handler=new PHPRequestHandler({phpFactory:async()=>php,documentRoot:"/app",absoluteUrl:"http://demo.local"});const e=await leerGuardado();if(e?.version===VERSION_DATOS)for(const[a,t]of Object.entries(e.archivos))php.writeFile(a,t);else{avisar("Creando la base SQLite y los datos de ejemplo…"),php.writeFile("/tmp/esquema.sql",esquema);const a=await php.run({code:`<?php
      $pdo = new PDO('sqlite:/datos/rigeltrace.sqlite', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
      $pdo->exec(file_get_contents('/tmp/esquema.sql'));`});if(a.errors)throw new Error(a.errors);await sembrar(php),await guardar()}avisar("Listo")}function atender(r){const e=cola.then(async()=>{const a=await handler.request({url:r.url,method:r.method,headers:r.headers,body:r.body}),t={};for(const[s,i]of Object.entries(a.headers))t[s]=i.join(", ");return/\.php/.test(r.url)&&programarGuardado(),{status:a.httpStatusCode,headers:t,body:a.bytes.slice()}});return cola=e.catch(()=>{}),e}let listo;self.onmessage=async r=>{if(r.data?.tipo==="iniciar"){listo=iniciar(r.data.zona||"UTC"),listo.then(()=>self.postMessage({tipo:"listo"}),a=>self.postMessage({tipo:"error",texto:String(a?.message??a)}));return}if(r.data?.tipo==="borrar"){clearTimeout(guardado),await cola,indexedDB.deleteDatabase(IDB),self.postMessage({tipo:"borrado"});return}const e=r.ports[0];if(e)try{await listo;const a=await atender(r.data);e.postMessage(a,[a.body.buffer])}catch(a){console.error("[demo]",a);const t=new TextEncoder().encode("La demo no pudo atender la petición");e.postMessage({status:500,headers:{"content-type":"text/plain; charset=utf-8"},body:t},[t.buffer])}};export{jspi as j,vacio$1 as v};
