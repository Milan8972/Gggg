import { LispModuleFile, SurveyProConfig } from '../types/surveypro';
import { getEffectiveAlias, SURVEY_BUTTONS } from '../data/catalog';

function escapeLispString(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function buildShortcutAliasesBlock(config: SurveyProConfig): string {
  const lines: string[] = [
    ';; ----------------------------------------------------------------',
    ';; SurveyPro CAD 2025 Command Shortcuts (Auto-generated)',
    `;; Shortcut Mode: ${config.shortcutMode === 'safe' ? 'Safe Prefix (Zero Native Conflicts)' : 'Requested Short Aliases'}`,
    ';; ----------------------------------------------------------------',
  ];

  const seen = new Set<string>();
  for (const btn of SURVEY_BUTTONS) {
    const alias = getEffectiveAlias(btn, config);
    if (!alias || alias === btn.command || seen.has(alias)) continue;
    seen.add(alias);
    lines.push(`(defun c:${alias} () (c:${btn.command}))`);
  }
  return lines.join('\n');
}

export function generateMainLsp(config: SurveyProConfig): string {
  const escapedInstall = escapeLispString(config.installPath);
  const aliasesBlock = buildShortcutAliasesBlock(config);

  return `;;; ============================================================================
;;; SurveyPro CAD 2025 — Master Controller (SurveyPro_Main.lsp)
;;; Compatibility : AutoCAD 2025 (Windows 10/11, 64-bit)
;;; Coordinate    : ${config.coordFormat} | System: UTM Zone ${config.utmZone}${config.hemisphere} (${config.datum})
;;; Units         : ${config.units} | Precision: ${config.decimalPlaces} decimals
;;; ============================================================================

(vl-load-com)

;; Global SurveyPro runtime settings
(setq *SP:VERSION*       "2025.1.0")
(setq *SP:WORKSPACE*     "${escapeLispString(config.workspaceName)}")
(setq *SP:UTM-ZONE*      ${config.utmZone})
(setq *SP:HEMISPHERE*    "${config.hemisphere}")
(setq *SP:DATUM*         "${config.datum}")
(setq *SP:COORD-FORMAT*  "${config.coordFormat}")
(setq *SP:DECIMALS*      ${config.decimalPlaces})
(setq *SP:LAYER-PREFIX*  "${escapeLispString(config.layerPrefix)}")
(setq *SP:TEXT-HT*       ${config.textHeight.toFixed(2)})
(setq *SP:PT-SIZE*       ${config.pointMarkerSize.toFixed(2)})
(setq *SP:INSTALL-PATH*  "${escapedInstall}")
(setq *SP:MODULES* '(
  "Coordinate_Tools.lsp"
  "Survey_Tools.lsp"
  "Road_Engineering.lsp"
  "CAD_Automation.lsp"
  "Export_Import.lsp"
))

;; Active document helper
(defun sp:doc ()
  (vla-get-ActiveDocument (vlax-get-acad-object))
)

;; Unified error handler wrapper supporting undo marks & system var restore
(defun sp:begin-cmd ( / doc )
  (setq *SP:OLD-ERROR*   *error*
        *SP:OLD-CMDECHO* (getvar "CMDECHO")
        *SP:OLD-OSMODE*  (getvar "OSMODE")
        *SP:OLD-CLAYER*  (getvar "CLAYER")
        doc              (sp:doc))
  (vla-StartUndoMark doc)
  (setvar "CMDECHO" 0)
  (defun *error* (msg)
    (if (and msg (not (wcmatch (strcase msg) "*BREAK*,*CANCEL*,*EXIT*")))
      (princ (strcat "\\n[SurveyPro Error] " msg))
      (princ "\\n[SurveyPro] Command cancelled.")
    )
    (sp:end-cmd)
    (princ)
  )
)

(defun sp:end-cmd ( / doc )
  (if *SP:OLD-OSMODE*  (setvar "OSMODE"  *SP:OLD-OSMODE*))
  (if *SP:OLD-CLAYER*  (setvar "CLAYER"  *SP:OLD-CLAYER*))
  (if *SP:OLD-CMDECHO* (setvar "CMDECHO" *SP:OLD-CMDECHO*))
  (setq doc (sp:doc))
  (if doc (vl-catch-all-apply 'vla-EndUndoMark (list doc)))
  (if *SP:OLD-ERROR* (setq *error* *SP:OLD-ERROR*))
  (setq *SP:OLD-ERROR* nil *SP:OLD-CMDECHO* nil *SP:OLD-OSMODE* nil *SP:OLD-CLAYER* nil)
  (princ)
)

;; Ensure a layer exists with ACI color and optional lineweight
(defun sp:ensure-layer (suffix aci / lname)
  (setq lname (strcat *SP:LAYER-PREFIX* suffix))
  (if (not (tblsearch "LAYER" lname))
    (entmake
      (list
        '(0 . "LAYER")
        '(100 . "AcDbSymbolTableRecord")
        '(100 . "AcDbLayerTableRecord")
        (cons 2 lname)
        '(70 . 0)
        (cons 62 aci)
        '(6 . "Continuous")
      )
    )
  )
  lname
)

;; Create all standard SurveyPro engineering layers
(defun sp:init-layers ()
  (sp:ensure-layer "SURVEY_PTS"    3)
  (sp:ensure-layer "POINT_TEXT"    2)
  (sp:ensure-layer "COORD_LABEL"   4)
  (sp:ensure-layer "TRAVERSE"      5)
  (sp:ensure-layer "TRAVERSE_ADJ"  3)
  (sp:ensure-layer "ALIGNMENT"     1)
  (sp:ensure-layer "CHAINAGE"      2)
  (sp:ensure-layer "ROAD_OFFSET"   6)
  (sp:ensure-layer "PROFILE"       4)
  (sp:ensure-layer "XS_SECTION"    5)
  (sp:ensure-layer "EARTHWORK"     30)
  (sp:ensure-layer "BOUNDARY"      4)
  (sp:ensure-layer "QC_DUPLICATES" 1)
)

;; Simple text entity helper
(defun sp:make-text (pt str ht rot layer / )
  (entmake
    (list
      '(0 . "TEXT")
      (cons 8 layer)
      (cons 10 pt)
      (cons 40 ht)
      (cons 1 str)
      (cons 50 rot)
    )
  )
)

;; Number formatting helper using active precision
(defun sp:fmt (val)
  (rtos val 2 *SP:DECIMALS*)
)

;; CSV string splitter supporting basic quoted fields
(defun sp:split-csv (line delim / len i ch inq buf out)
  (setq len (strlen line) i 1 inq nil buf "" out '())
  (while (<= i len)
    (setq ch (substr line i 1))
    (cond
      ((= ch "\\"")
       (setq inq (not inq)))
      ((and (= ch delim) (not inq))
       (setq out (append out (list buf)) buf ""))
      (T
       (setq buf (strcat buf ch)))
    )
    (setq i (1+ i))
  )
  (append out (list buf))
)

;; Resolve module path inside Support Path or install folder
(defun sp:find-module (fname / rel full)
  (setq rel (strcat "SurveyPro_Tools\\\\" fname))
  (cond
    ((findfile rel))
    ((findfile (strcat *SP:INSTALL-PATH* "\\\\" rel)))
    ((findfile fname))
    (T nil)
  )
)

;; Load all SurveyPro tool modules
(defun c:SP_LOAD_ALL ( / loaded failed path)
  (setq loaded 0 failed '())
  (foreach fname *SP:MODULES*
    (setq path (sp:find-module fname))
    (if path
      (progn
        (if (vl-catch-all-error-p (vl-catch-all-apply 'load (list path)))
          (setq failed (append failed (list fname)))
          (setq loaded (1+ loaded))
        )
      )
      (setq failed (append failed (list fname)))
    )
  )
  (sp:init-layers)
  (princ (strcat "\\n[SurveyPro CAD 2025] Loaded " (itoa loaded) "/" (itoa (length *SP:MODULES*)) " modules."))
  (if failed
    (princ (strcat "\\n[SurveyPro Warning] Missing/failed modules: " (vl-princ-to-string failed)))
  )
  (princ)
)

;; Master command
(defun c:SP_MAIN ()
  (c:SP_LOAD_ALL)
  (setvar "INSUNITS" 6)
  (setvar "LUNITS" 2)
  (setvar "LUPREC" *SP:DECIMALS*)
  (princ
    (strcat
      "\\n========================================================"
      "\\n SurveyPro CAD 2025 Ready | Workspace: " *SP:WORKSPACE*
      "\\n System: UTM Zone " (itoa *SP:UTM-ZONE*) *SP:HEMISPHERE* " (" *SP:DATUM* ")"
      " | Format: " *SP:COORD-FORMAT* " | Units: Meters"
      "\\n Type SP_ABOUT or use the SURVEYPRO Ribbon tabs."
      "\\n========================================================"
    )
  )
  (princ)
)

;; Unified settings overview
(defun c:SP_SETTINGS ( / opt)
  (initget "Units Coord Utm Layer Text")
  (setq opt (getkword "\\nSurveyPro Settings [Units/Coord/Utm/Layer/Text] <Utm>: "))
  (cond
    ((= opt "Units") (c:SP_UNIT_SETTINGS))
    ((= opt "Coord") (c:SP_COORD_SETTINGS))
    ((= opt "Layer") (c:SP_LAYER_SETTINGS))
    ((= opt "Text")  (c:SP_TEXT_SETTINGS))
    (T               (c:SP_UTM_SETTINGS))
  )
  (princ)
)

(defun c:SP_UNIT_SETTINGS ( / dec)
  (setvar "INSUNITS" 6)
  (setvar "LUNITS" 2)
  (setq dec (getint (strcat "\\nDecimal precision (0-6) <" (itoa *SP:DECIMALS*) ">: ")))
  (if (and dec (>= dec 0) (<= dec 6))
    (progn (setq *SP:DECIMALS* dec) (setvar "LUPREC" dec))
  )
  (princ (strcat "\\n[SurveyPro] Units set to Meters, Precision = " (itoa *SP:DECIMALS*) "."))
  (princ)
)

(defun c:SP_COORD_SETTINGS ( / kw)
  (initget "PENZD PNEZD")
  (setq kw (getkword (strcat "\\nCoordinate format [PENZD/PNEZD] <" (vl-string-translate "," "" *SP:COORD-FORMAT*) ">: ")))
  (if (= kw "PNEZD") (setq *SP:COORD-FORMAT* "P,N,E,Z,D"))
  (if (= kw "PENZD") (setq *SP:COORD-FORMAT* "P,E,N,Z,D"))
  (princ (strcat "\\n[SurveyPro] Active coordinate format: " *SP:COORD-FORMAT*))
  (princ)
)

(defun c:SP_UTM_SETTINGS ( / z h)
  (setq z (getint (strcat "\\nUTM Zone (1-60) <" (itoa *SP:UTM-ZONE*) ">: ")))
  (if (and z (>= z 1) (<= z 60)) (setq *SP:UTM-ZONE* z))
  (initget "N S")
  (setq h (getkword (strcat "\\nHemisphere [N/S] <" *SP:HEMISPHERE* ">: ")))
  (if h (setq *SP:HEMISPHERE* h))
  (princ (strcat "\\n[SurveyPro] Active UTM: Zone " (itoa *SP:UTM-ZONE*) *SP:HEMISPHERE* " (" *SP:DATUM* ")"))
  (princ)
)

(defun c:SP_LAYER_SETTINGS ( / pfx)
  (setq pfx (getstring (strcat "\\nLayer prefix <" *SP:LAYER-PREFIX* ">: ")))
  (if (and pfx (> (strlen pfx) 0)) (setq *SP:LAYER-PREFIX* pfx))
  (sp:init-layers)
  (princ (strcat "\\n[SurveyPro] Standard layers refreshed with prefix: " *SP:LAYER-PREFIX*))
  (princ)
)

(defun c:SP_TEXT_SETTINGS ( / th ps)
  (setq th (getreal (strcat "\\nText height (m) <" (rtos *SP:TEXT-HT* 2 2) ">: ")))
  (if (and th (> th 0.0)) (setq *SP:TEXT-HT* th))
  (setq ps (getreal (strcat "\\nPoint marker size (m) <" (rtos *SP:PT-SIZE* 2 2) ">: ")))
  (if (and ps (> ps 0.0)) (setq *SP:PT-SIZE* ps))
  (princ (strcat "\\n[SurveyPro] Text=" (rtos *SP:TEXT-HT* 2 2) "m, Marker=" (rtos *SP:PT-SIZE* 2 2) "m."))
  (princ)
)

(defun c:SP_ABOUT ()
  (alert
    (strcat
      "SurveyPro CAD 2025 (v" *SP:VERSION* ")\\n"
      "Workspace: " *SP:WORKSPACE* "\\n"
      "Coordinate Format: " *SP:COORD-FORMAT* "\\n"
      "UTM System: Zone " (itoa *SP:UTM-ZONE*) *SP:HEMISPHERE* " (" *SP:DATUM* ")\\n"
      "Units: Meters | Precision: " (itoa *SP:DECIMALS*) " decimals\\n"
      "Layer Prefix: " *SP:LAYER-PREFIX* "\\n"
      "Registered Tools: ${SURVEY_BUTTONS.length} Ribbon Commands"
    )
  )
  (princ)
)

${aliasesBlock}

(princ "\\n[SurveyPro CAD 2025] Master controller loaded. Run SP_MAIN to initialize.")
(princ)
`;
}

export function generateStartupLsp(config: SurveyProConfig): string {
  const escapedInstall = escapeLispString(config.installPath);
  return `;;; ============================================================================
;;; SurveyPro CAD 2025 — Startup Loader (SurveyPro_Startup.lsp)
;;; Place inside AutoCAD Startup Suite (APPLOAD) or call from acaddoc.lsp
;;; ============================================================================

(vl-load-com)

(defun sp:startup ( / mainPath cuixPath)
  (setq mainPath
    (cond
      ((findfile "SurveyPro_Main.lsp"))
      ((findfile "${escapedInstall}\\\\SurveyPro_Main.lsp"))
      (T nil)
    )
  )
  (setq cuixPath
    (cond
      ((findfile "SurveyPro.cuix"))
      ((findfile "${escapedInstall}\\\\SurveyPro.cuix"))
      (T nil)
    )
  )

  ;; 1. Load partial CUIX if not yet loaded
  (if (and cuixPath (not (menugroup "SURVEYPRO")))
    (progn
      (vl-catch-all-apply 'vl-cmdf (list "_.CUILOAD" cuixPath))
      (princ (strcat "\\n[SurveyPro] Loaded CUIX: " cuixPath))
    )
  )

  ;; 2. Load master AutoLISP controller and tool modules
  (if mainPath
    (progn
      (load mainPath)
      (c:SP_MAIN)
    )
    (princ "\\n[SurveyPro Warning] SurveyPro_Main.lsp not found in Support File Search Path.")
  )

  ;; 3. Display Ribbon safely
  (if (= (getvar "RIBBONSTATE") 0)
    (vl-catch-all-apply 'vl-cmdf (list "_.RIBBON"))
  )

  ;; 4. Report workspace guidance
  (princ "\\n[SurveyPro Startup] Complete. Switch workspace to '${escapeLispString(config.workspaceName)}' if needed.")
  (princ)
)

(sp:startup)
`;
}

export function generateCoordinateToolsLsp(): string {
  return `;;; ============================================================================
;;; SurveyPro CAD 2025 — Coordinate Tools Module (Coordinate_Tools.lsp)
;;; Real WGS84 Transverse Mercator UTM <-> Geographic math + inquiry commands
;;; ============================================================================

(vl-load-com)

;; Tangent helper (AutoLISP has sin/cos only)
(defun sp:tan (a) (/ (sin a) (cos a)))

;; Convert decimal degrees to DMS string
(defun sp:deg->dms (deg / norm d mf m s)
  (setq norm (rem deg 360.0))
  (if (< norm 0.0) (setq norm (+ norm 360.0)))
  (setq d  (fix norm)
        mf (* (- norm d) 60.0)
        m  (fix mf)
        s  (* (- mf m) 60.0))
  (strcat (itoa d) "d " (itoa m) "' " (rtos s 2 1) "\\"")
)

;; Compute whole-circle azimuth from North (degrees) between p1 and p2
(defun sp:azimuth-deg (p1 p2 / de dn ang)
  (setq de (- (car p2) (car p1))
        dn (- (cadr p2) (cadr p1)))
  (setq ang (* (/ 180.0 pi) (atan de dn)))
  (if (< ang 0.0) (+ ang 360.0) ang)
)

;; Quadrant bearing string from whole-circle azimuth
(defun sp:quad-bearing (az / a)
  (setq a (rem az 360.0))
  (if (< a 0.0) (setq a (+ a 360.0)))
  (cond
    ((<= a 90.0)  (strcat "N " (sp:deg->dms a) " E"))
    ((<= a 180.0) (strcat "S " (sp:deg->dms (- 180.0 a)) " E"))
    ((<= a 270.0) (strcat "S " (sp:deg->dms (- a 180.0)) " W"))
    (T            (strcat "N " (sp:deg->dms (- 360.0 a)) " W"))
  )
)

;; WGS84 Transverse Mercator: UTM (E, N, Zone, "N"|"S") -> (LatDeg LonDeg)
(defun sp:utm->latlon (east north zone hemi / a f e2 ep2 k0 x y lon0 m e1 mu
                                              phi1 s1 c1 t1 n1 r1 d lat lon)
  (setq a   6378137.0
        f   (/ 1.0 298.257223563)
        e2  (- (* 2.0 f) (* f f))
        ep2 (/ e2 (- 1.0 e2))
        k0  0.9996
        x   (- east 500000.0)
        y   (if (= (strcase hemi) "S") (- north 10000000.0) north)
        lon0 (* (/ pi 180.0) (+ (* (- zone 1) 6.0) -177.0))
        m   (/ y k0)
        e1  (/ (- 1.0 (sqrt (- 1.0 e2))) (+ 1.0 (sqrt (- 1.0 e2))))
        mu  (/ m (* a (- 1.0 (/ e2 4.0) (/ (* 3.0 (expt e2 2)) 64.0) (/ (* 5.0 (expt e2 3)) 256.0)))))
  (setq phi1
    (+ mu
       (* (- (/ (* 3.0 e1) 2.0) (/ (* 27.0 (expt e1 3)) 32.0)) (sin (* 2.0 mu)))
       (* (- (/ (* 21.0 (expt e1 2)) 16.0) (/ (* 55.0 (expt e1 4)) 32.0)) (sin (* 4.0 mu)))
       (* (/ (* 151.0 (expt e1 3)) 96.0) (sin (* 6.0 mu)))
       (* (/ (* 1097.0 (expt e1 4)) 512.0) (sin (* 8.0 mu)))))
  (setq s1 (sin phi1)
        c1 (* ep2 (cos phi1) (cos phi1))
        t1 (expt (sp:tan phi1) 2)
        n1 (/ a (sqrt (- 1.0 (* e2 s1 s1))))
        r1 (/ (* a (- 1.0 e2)) (expt (- 1.0 (* e2 s1 s1)) 1.5))
        d  (/ x (* n1 k0)))
  (setq lat
    (- phi1
       (* (/ (* n1 (sp:tan phi1)) r1)
          (+ (/ (* d d) 2.0)
             (* -1.0 (/ (* (+ 5.0 (* 3.0 t1) (* 10.0 c1) (* -4.0 c1 c1) (* -9.0 ep2)) (expt d 4)) 24.0))
             (/ (* (+ 61.0 (* 90.0 t1) (* 298.0 c1) (* 45.0 t1 t1) (* -252.0 ep2) (* -3.0 c1 c1)) (expt d 6)) 720.0)))))
  (setq lon
    (+ lon0
       (/ (+ d
             (* -1.0 (/ (* (+ 1.0 (* 2.0 t1) c1) (expt d 3)) 6.0))
             (/ (* (+ 5.0 (* -2.0 c1) (* 28.0 t1) (* -3.0 c1 c1) (* 8.0 ep2) (* 24.0 t1 t1)) (expt d 5)) 120.0))
          (cos phi1))))
  (list (* lat (/ 180.0 pi)) (* lon (/ 180.0 pi)))
)

;; WGS84 Transverse Mercator: (LatDeg LonDeg Zone) -> (East North "N"|"S")
(defun sp:latlon->utm (latDeg lonDeg zone / a f e2 ep2 k0 lat lon lon0 s c tc n t cv av m east north hemi)
  (setq a    6378137.0
        f    (/ 1.0 298.257223563)
        e2   (- (* 2.0 f) (* f f))
        ep2  (/ e2 (- 1.0 e2))
        k0   0.9996
        lat  (* latDeg (/ pi 180.0))
        lon  (* lonDeg (/ pi 180.0))
        lon0 (* (/ pi 180.0) (+ (* (- zone 1) 6.0) -177.0))
        s    (sin lat)
        c    (cos lat)
        tc   (sp:tan lat)
        n    (/ a (sqrt (- 1.0 (* e2 s s))))
        t    (* tc tc)
        cv   (* ep2 c c)
        av   (* c (- lon lon0)))
  (setq m
    (* a
       (+ (* (- 1.0 (/ e2 4.0) (/ (* 3.0 (expt e2 2)) 64.0) (/ (* 5.0 (expt e2 3)) 256.0)) lat)
          (* -1.0 (+ (/ (* 3.0 e2) 8.0) (/ (* 3.0 (expt e2 2)) 32.0) (/ (* 45.0 (expt e2 3)) 1024.0)) (sin (* 2.0 lat)))
          (* (+ (/ (* 15.0 (expt e2 2)) 256.0) (/ (* 45.0 (expt e2 3)) 1024.0)) (sin (* 4.0 lat)))
          (* -1.0 (/ (* 35.0 (expt e2 3)) 3072.0) (sin (* 6.0 lat))))))
  (setq east
    (+ 500000.0
       (* k0 n
          (+ av
             (/ (* (+ 1.0 (- t) cv) (expt av 3)) 6.0)
             (/ (* (+ 5.0 (* -18.0 t) (* t t) (* 72.0 cv) (* -58.0 ep2)) (expt av 5)) 120.0)))))
  (setq north
    (* k0
       (+ m
          (* n tc
             (+ (/ (* av av) 2.0)
                (/ (* (+ 5.0 (- t) (* 9.0 cv) (* 4.0 cv cv)) (expt av 4)) 24.0)
                (/ (* (+ 61.0 (* -58.0 t) (* t t) (* 600.0 cv) (* -330.0 ep2)) (expt av 6)) 720.0))))))
  (setq hemi (if (< latDeg 0.0) "S" "N"))
  (if (= hemi "S") (setq north (+ north 10000000.0)))
  (list east north hemi)
)

;; 1. Live Coordinate Display
(defun c:SP_COORD_DISP ( / pt)
  (princ "\\nPick points to display E, N, Z (Enter/ESC to stop):")
  (while (setq pt (getpoint "\\nPoint: "))
    (princ (strcat "\\n  E=" (sp:fmt (car pt)) "  N=" (sp:fmt (cadr pt)) "  Z=" (sp:fmt (caddr pt)) " m"))
  )
  (princ)
)

;; 2. Create Survey Point (P, E, N, Z, D)
(defun c:SP_PT_CREATE ( / pid desc pt zval lyrPt lyrTxt)
  (sp:begin-cmd)
  (setq lyrPt  (sp:ensure-layer "SURVEY_PTS" 3)
        lyrTxt (sp:ensure-layer "POINT_TEXT" 2))
  (setq pid (getstring T "\\nPoint ID <P1>: "))
  (if (= pid "") (setq pid "P1"))
  (setq desc (getstring T "\\nDescription <SURVEY>: "))
  (if (= desc "") (setq desc "SURVEY"))
  (setq pt (getpoint "\\nPick point location: "))
  (if pt
    (progn
      (setq zval (getreal (strcat "\\nElevation Z (m) <" (sp:fmt (caddr pt)) ">: ")))
      (if (null zval) (setq zval (caddr pt)))
      (entmake (list '(0 . "POINT") (cons 8 lyrPt) (cons 10 (list (car pt) (cadr pt) zval))))
      (sp:make-text
        (list (+ (car pt) (* *SP:TEXT-HT* 0.6)) (+ (cadr pt) (* *SP:TEXT-HT* 0.6)) zval)
        (strcat pid "  RL=" (sp:fmt zval) "  " desc)
        *SP:TEXT-HT*
        0.0
        lyrTxt
      )
      (princ (strcat "\\n[Created] " pid "," (sp:fmt (car pt)) "," (sp:fmt (cadr pt)) "," (sp:fmt zval) "," desc))
    )
  )
  (sp:end-cmd)
)

;; 3. Distance Calculator (2D / 3D / Grade / Bearing)
(defun c:SP_DIST ( / p1 p2 de dn dz dh ds gr az)
  (setq p1 (getpoint "\\nPick first point: "))
  (if p1
    (progn
      (setq p2 (getpoint p1 "\\nPick second point: "))
      (if p2
        (progn
          (setq de (- (car p2) (car p1))
                dn (- (cadr p2) (cadr p1))
                dz (- (caddr p2) (caddr p1))
                dh (sqrt (+ (* de de) (* dn dn)))
                ds (sqrt (+ (* dh dh) (* dz dz)))
                gr (if (> dh 0.0) (* 100.0 (/ dz dh)) 0.0)
                az (sp:azimuth-deg p1 p2))
          (princ
            (strcat
              "\\n--- SurveyPro Distance Result ---"
              "\\n  dE=" (sp:fmt de) " m  dN=" (sp:fmt dn) " m  dZ=" (sp:fmt dz) " m"
              "\\n  Horizontal=" (sp:fmt dh) " m  Slope=" (sp:fmt ds) " m  Grade=" (rtos gr 2 2) "%"
              "\\n  Azimuth=" (sp:deg->dms az) "  Bearing=" (sp:quad-bearing az)
            )
          )
        )
      )
    )
  )
  (princ)
)

;; 4. Area Calculator (m2, Hectares, Acres)
(defun c:SP_AREA ( / ent areaM2 perim)
  (sp:begin-cmd)
  (setq ent (car (entsel "\\nSelect closed polyline: ")))
  (if (and ent (vlax-curve-isClosed ent))
    (progn
      (setq areaM2 (vlax-curve-getArea ent)
            perim  (vlax-curve-getDistAtParam ent (vlax-curve-getEndParam ent)))
      (princ
        (strcat
          "\\n--- SurveyPro Area Result ---"
          "\\n  Area      = " (rtos areaM2 2 3) " m2"
          "\\n  Hectares  = " (rtos (/ areaM2 10000.0) 2 5) " ha"
          "\\n  Acres     = " (rtos (/ areaM2 4046.8564) 2 5) " ac"
          "\\n  Perimeter = " (rtos perim 2 3) " m"
        )
      )
    )
    (princ "\\n[SurveyPro] Please select a valid closed polyline or curve.")
  )
  (sp:end-cmd)
)

;; 5. Point Coordinate Callout
(defun c:SP_PT_COORD ( / pt ans lyr)
  (sp:begin-cmd)
  (setq pt (getpoint "\\nPick point for coordinates: "))
  (if pt
    (progn
      (princ (strcat "\\n  E=" (sp:fmt (car pt)) "  N=" (sp:fmt (cadr pt)) "  Z=" (sp:fmt (caddr pt))))
      (initget "Yes No")
      (setq ans (getkword "\\nPlace coordinate label in drawing? [Yes/No] <Yes>: "))
      (if (/= ans "No")
        (progn
          (setq lyr (sp:ensure-layer "COORD_LABEL" 4))
          (sp:make-text
            (list (+ (car pt) *SP:TEXT-HT*) (+ (cadr pt) *SP:TEXT-HT*) (caddr pt))
            (strcat "E=" (sp:fmt (car pt)) " N=" (sp:fmt (cadr pt)) " Z=" (sp:fmt (caddr pt)))
            *SP:TEXT-HT* 0.0 lyr
          )
        )
      )
    )
  )
  (sp:end-cmd)
)

;; 6. Chained Point-to-Point Distance
(defun c:SP_P2P_DIST ( / p1 p2 tot seg)
  (setq tot 0.0 p1 (getpoint "\\nStart point: "))
  (while (and p1 (setq p2 (getpoint p1 "\\nNext point (Enter to finish): ")))
    (setq seg (distance (list (car p1) (cadr p1)) (list (car p2) (cadr p2)))
          tot (+ tot seg))
    (princ (strcat "\\n  Segment=" (sp:fmt seg) " m  |  Cumulative=" (sp:fmt tot) " m"))
    (setq p1 p2)
  )
  (princ (strcat "\\n[Total Distance] " (sp:fmt tot) " m"))
  (princ)
)

;; 7. Bearing & Azimuth
(defun c:SP_BEARING ( / p1 p2 az)
  (setq p1 (getpoint "\\nFrom point: "))
  (if (and p1 (setq p2 (getpoint p1 "\\nTo point: ")))
    (progn
      (setq az (sp:azimuth-deg p1 p2))
      (princ
        (strcat
          "\\n  Quadrant Bearing : " (sp:quad-bearing az)
          "\\n  Whole-Circle Az  : " (sp:deg->dms az)
          "\\n  Back Azimuth     : " (sp:deg->dms (+ az 180.0))
          "\\n  Distance         : " (sp:fmt (distance (list (car p1) (cadr p1)) (list (car p2) (cadr p2)))) " m"
        )
      )
    )
  )
  (princ)
)

(defun c:SP_AZIMUTH () (c:SP_BEARING))

;; 8. Coordinate Conversion (UTM <-> WGS84 Lat/Lon)
(defun c:SP_COORD_CONV ( / mode pt ll lat lon res)
  (initget "UTMtoLL LLtoUTM")
  (setq mode (getkword "\\nConversion [UTMtoLL/LLtoUTM] <UTMtoLL>: "))
  (if (= mode "LLtoUTM")
    (progn
      (setq lat (getreal "\\nLatitude (decimal deg): ")
            lon (getreal "\\nLongitude (decimal deg): "))
      (if (and lat lon)
        (progn
          (setq res (sp:latlon->utm lat lon *SP:UTM-ZONE*))
          (princ (strcat "\\n  Zone " (itoa *SP:UTM-ZONE*) (caddr res)
                         "  E=" (sp:fmt (car res)) " m  N=" (sp:fmt (cadr res)) " m"))
        )
      )
    )
    (progn
      (setq pt (getpoint "\\nPick UTM point: "))
      (if pt
        (progn
          (setq ll (sp:utm->latlon (car pt) (cadr pt) *SP:UTM-ZONE* *SP:HEMISPHERE*))
          (princ (strcat "\\n  WGS84 Lat=" (rtos (car ll) 2 7) "  Lon=" (rtos (cadr ll) 2 7)))
        )
      )
    )
  )
  (princ)
)

;; 9. UTM Zone Reprojection
(defun c:SP_UTM_ZONE_CONV ( / pt tz ll out)
  (setq pt (getpoint "\\nPick point in current UTM zone: "))
  (if pt
    (progn
      (setq tz (getint (strcat "\\nTarget UTM Zone (1-60) <" (itoa *SP:UTM-ZONE*) ">: ")))
      (if (and tz (>= tz 1) (<= tz 60))
        (progn
          (setq ll  (sp:utm->latlon (car pt) (cadr pt) *SP:UTM-ZONE* *SP:HEMISPHERE*)
                out (sp:latlon->utm (car ll) (cadr ll) tz))
          (princ
            (strcat
              "\\n  Source Zone " (itoa *SP:UTM-ZONE*) *SP:HEMISPHERE* ": E=" (sp:fmt (car pt)) " N=" (sp:fmt (cadr pt))
              "\\n  Target Zone " (itoa tz) (caddr out) ": E=" (sp:fmt (car out)) " N=" (sp:fmt (cadr out))
            )
          )
        )
      )
    )
  )
  (princ)
)

;; 10. Batch Coordinate Labels on Selected POINTs
(defun c:SP_COORD_LABEL ( / ss i ent pt lyr)
  (sp:begin-cmd)
  (setq lyr (sp:ensure-layer "COORD_LABEL" 4))
  (setq ss (ssget '((0 . "POINT"))))
  (if ss
    (progn
      (setq i 0)
      (while (< i (sslength ss))
        (setq ent (entget (ssname ss i))
              pt  (cdr (assoc 10 ent)))
        (sp:make-text
          (list (+ (car pt) (* *SP:TEXT-HT* 0.5)) (+ (cadr pt) (* *SP:TEXT-HT* 0.5)) (caddr pt))
          (strcat "E=" (sp:fmt (car pt)) " N=" (sp:fmt (cadr pt)) " Z=" (sp:fmt (caddr pt)))
          *SP:TEXT-HT* 0.0 lyr
        )
        (setq i (1+ i))
      )
      (princ (strcat "\\n[SurveyPro] Labeled " (itoa (sslength ss)) " survey points."))
    )
    (princ "\\n[SurveyPro] No POINT entities selected.")
  )
  (sp:end-cmd)
)

(princ "\\n[SurveyPro] Coordinate_Tools.lsp loaded.")
(princ)
`;
}

export function generateSurveyToolsLsp(): string {
  return `;;; ============================================================================
;;; SurveyPro CAD 2025 — Survey Engineering Tools (Survey_Tools.lsp)
;;; Traverse, Bowditch, Transit Rule, Leveling (HI & Rise/Fall), Profile, XS, Offset
;;; ============================================================================

(vl-load-com)

;; Extract vertices from LWPolyline
(defun sp:get-poly-verts (ent / ed out)
  (setq ed (entget ent) out '())
  (foreach item ed
    (if (= (car item) 10)
      (setq out (append out (list (cdr item))))
    )
  )
  out
)

;; 1. Traverse Calculation
(defun c:SP_TRAVERSE ( / ent verts i n p1 p2 dE dN len perim sumE sumN misc prec)
  (setq ent (car (entsel "\\nSelect traverse polyline: ")))
  (if ent
    (progn
      (setq verts (sp:get-poly-verts ent)
            n     (length verts)
            perim 0.0 sumE 0.0 sumN 0.0 i 0)
      (if (>= n 2)
        (progn
          (princ "\\n--- Traverse Summary ---")
          (while (< i (1- n))
            (setq p1 (nth i verts)
                  p2 (nth (1+ i) verts)
                  dE (- (car p2) (car p1))
                  dN (- (cadr p2) (cadr p1))
                  len (sqrt (+ (* dE dE) (* dN dN)))
                  perim (+ perim len)
                  sumE (+ sumE dE)
                  sumN (+ sumN dN))
            (princ (strcat "\\n  Leg " (itoa (1+ i)) ": L=" (sp:fmt len)
                           " m  dE=" (sp:fmt dE) "  dN=" (sp:fmt dN)
                           "  Az=" (sp:deg->dms (sp:azimuth-deg p1 p2))))
            (setq i (1+ i))
          )
          (setq misc (sqrt (+ (* sumE sumE) (* sumN sumN)))
                prec (if (> misc 0.00001) (fix (/ perim misc)) 9999999))
          (princ (strcat "\\n  Perimeter=" (sp:fmt perim) " m | Misclosure=" (sp:fmt misc)
                         " m | Precision=1:" (itoa prec)))
        )
      )
    )
  )
  (princ)
)

;; 2. Bowditch (Compass Rule) Adjustment
(defun c:SP_BOWDITCH ( / ent verts i n p1 p2 legs perim errE errN curE curN adjPts lyr)
  (sp:begin-cmd)
  (setq lyr (sp:ensure-layer "TRAVERSE_ADJ" 3))
  (setq ent (car (entsel "\\nSelect closed traverse polyline (open gap allowed): ")))
  (if ent
    (progn
      (setq verts (sp:get-poly-verts ent)
            n     (length verts)
            legs  '() perim 0.0 errE 0.0 errN 0.0 i 0)
      (while (< i (1- n))
        (setq p1 (nth i verts) p2 (nth (1+ i) verts)
              dE (- (car p2) (car p1))
              dN (- (cadr p2) (cadr p1))
              len (sqrt (+ (* dE dE) (* dN dN)))
              perim (+ perim len)
              errE (+ errE dE)
              errN (+ errN dN)
              legs (append legs (list (list len dE dN)))
              i (1+ i))
      )
      (setq curE (car (car verts)) curN (cadr (car verts)) adjPts (list (list 10 curE curN)))
      (foreach leg legs
        (setq cE (* -1.0 errE (/ (car leg) (if (> perim 0.0) perim 1.0)))
              cN (* -1.0 errN (/ (car leg) (if (> perim 0.0) perim 1.0)))
              curE (+ curE (cadr leg) cE)
              curN (+ curN (caddr leg) cN)
              adjPts (append adjPts (list (list 10 curE curN))))
      )
      (entmake
        (append
          (list '(0 . "LWPOLYLINE") '(100 . "AcDbEntity") (cons 8 lyr)
                '(100 . "AcDbPolyline") (cons 90 (length adjPts)) '(70 . 1))
          adjPts
        )
      )
      (princ (strcat "\\n[Bowditch] Adjusted " (itoa (length legs)) " legs | ErrE=" (sp:fmt errE)
                     " ErrN=" (sp:fmt errN) " | Drawn on " lyr))
    )
  )
  (sp:end-cmd)
)

;; 3. Transit Rule Adjustment
(defun c:SP_TRANSIT ( / ent verts i n p1 p2 legs sumAbsE sumAbsN errE errN curE curN adjPts lyr)
  (sp:begin-cmd)
  (setq lyr (sp:ensure-layer "TRAVERSE_ADJ" 3))
  (setq ent (car (entsel "\\nSelect traverse polyline: ")))
  (if ent
    (progn
      (setq verts (sp:get-poly-verts ent)
            n     (length verts)
            legs '() sumAbsE 0.0 sumAbsN 0.0 errE 0.0 errN 0.0 i 0)
      (while (< i (1- n))
        (setq p1 (nth i verts) p2 (nth (1+ i) verts)
              dE (- (car p2) (car p1))
              dN (- (cadr p2) (cadr p1))
              sumAbsE (+ sumAbsE (abs dE))
              sumAbsN (+ sumAbsN (abs dN))
              errE (+ errE dE)
              errN (+ errN dN)
              legs (append legs (list (list dE dN)))
              i (1+ i))
      )
      (setq curE (car (car verts)) curN (cadr (car verts)) adjPts (list (list 10 curE curN)))
      (foreach leg legs
        (setq cE (* -1.0 errE (/ (abs (car leg)) (if (> sumAbsE 0.0) sumAbsE 1.0)))
              cN (* -1.0 errN (/ (abs (cadr leg)) (if (> sumAbsN 0.0) sumAbsN 1.0)))
              curE (+ curE (car leg) cE)
              curN (+ curN (cadr leg) cN)
              adjPts (append adjPts (list (list 10 curE curN))))
      )
      (entmake
        (append
          (list '(0 . "LWPOLYLINE") '(100 . "AcDbEntity") (cons 8 lyr)
                '(100 . "AcDbPolyline") (cons 90 (length adjPts)) '(70 . 1))
          adjPts
        )
      )
      (princ (strcat "\\n[Transit Rule] Adjusted " (itoa (length legs)) " legs onto " lyr))
    )
  )
  (sp:end-cmd)
)

;; 4. Level Calculation (Rise & Fall)
(defun c:SP_LEVEL ( / bm prev bs r rl diff sumRise sumFall sumBS sumFS stn)
  (setq bm (getreal "\\nStarting Benchmark RL (m): ")
        bs (getreal "\\nBacksight (BS) reading (m): "))
  (if (and bm bs)
    (progn
      (setq rl bm prev bs sumBS bs sumFS 0.0 sumRise 0.0 sumFall 0.0 stn 1)
      (while (setq r (getreal (strcat "\\nStation " (itoa stn) " Fore/Inter reading (Enter to stop): ")))
        (setq diff (- prev r)
              rl (+ rl diff)
              prev r
              stn (1+ stn))
        (if (>= diff 0.0)
          (setq sumRise (+ sumRise diff))
          (setq sumFall (+ sumFall (abs diff)))
        )
        (princ (strcat "\\n  " (if (>= diff 0.0) "Rise=" "Fall=") (sp:fmt (abs diff)) " m  |  RL=" (sp:fmt rl) " m"))
      )
      (setq sumFS prev)
      (princ (strcat "\\n[Check] SumRise-SumFall=" (sp:fmt (- sumRise sumFall)) " m | FinalRL-BM=" (sp:fmt (- rl bm)) " m"))
    )
  )
  (princ)
)

;; 5. Single-Setup Reduced Level (RL) Calculation
(defun c:SP_RL_CALC ( / bm bs fs hi rl pt lyr)
  (sp:begin-cmd)
  (setq bm (getreal "\\nBenchmark RL (m): ")
        bs (getreal "\\nBacksight BS (m): ")
        fs (getreal "\\nForesight/IS (m): "))
  (if (and bm bs fs)
    (progn
      (setq hi (+ bm bs) rl (- hi fs))
      (princ (strcat "\\n  HI = " (sp:fmt hi) " m  |  Reduced Level (RL) = " (sp:fmt rl) " m"))
      (setq pt (getpoint "\\nOptional pick to label RL (Enter to skip): "))
      (if pt
        (progn
          (setq lyr (sp:ensure-layer "POINT_TEXT" 2))
          (sp:make-text pt (strcat "RL " (sp:fmt rl)) *SP:TEXT-HT* 0.0 lyr)
        )
      )
    )
  )
  (sp:end-cmd)
)

;; 6. Height of Instrument (HI) Method
(defun c:SP_HI_METHOD ( / bm bs hi isOrFs rl)
  (setq bm (getreal "\\nKnown BM RL (m): ")
        bs (getreal "\\nBacksight (BS) (m): "))
  (if (and bm bs)
    (progn
      (setq hi (+ bm bs))
      (princ (strcat "\\n  Height of Instrument (HI) = " (sp:fmt hi) " m"))
      (while (setq isOrFs (getreal "\\nStaff reading IS/FS (Enter to end): "))
        (setq rl (- hi isOrFs))
        (princ (strcat "\\n    RL = " (sp:fmt rl) " m"))
      )
    )
  )
  (princ)
)

;; 7. Longitudinal Profile Generation
(defun c:SP_PROFILE ( / base datum ve stn rl pts lyr)
  (sp:begin-cmd)
  (setq lyr (sp:ensure-layer "PROFILE" 4)
        base (getpoint "\\nPick profile origin point: "))
  (if base
    (progn
      (setq datum (getreal "\\nDatum RL (m) <10.0>: "))
      (if (null datum) (setq datum 10.0))
      (setq ve (getreal "\\nVertical Exaggeration <10.0>: "))
      (if (null ve) (setq ve 10.0))
      (setq pts '())
      (while (setq stn (getreal "\\nStation Chainage (m, Enter to draw): "))
        (setq rl (getreal "\\nGround RL (m): "))
        (if rl
          (setq pts (append pts (list (list (+ (car base) stn) (+ (cadr base) (* (- rl datum) ve))))))
        )
      )
      (if (>= (length pts) 2)
        (progn
          (entmake
            (append
              (list '(0 . "LWPOLYLINE") '(100 . "AcDbEntity") (cons 8 lyr)
                    '(100 . "AcDbPolyline") (cons 90 (length pts)) '(70 . 0))
              (mapcar '(lambda (p) (list 10 (car p) (cadr p))) pts)
            )
          )
          (sp:make-text (list (car base) (- (cadr base) (* *SP:TEXT-HT* 2.0)))
                        (strcat "DATUM = " (sp:fmt datum) " m  (VE=" (rtos ve 2 1) "x)")
                        *SP:TEXT-HT* 0.0 lyr)
          (princ (strcat "\\n[SurveyPro] Profile drafted with " (itoa (length pts)) " stations."))
        )
      )
    )
  )
  (sp:end-cmd)
)

;; 8. Cross Section Generation
(defun c:SP_CROSS_SECTION ( / base datum off rl pts lyr)
  (sp:begin-cmd)
  (setq lyr (sp:ensure-layer "XS_SECTION" 5)
        base (getpoint "\\nPick cross-section centerline origin: "))
  (if base
    (progn
      (setq datum (getreal "\\nDatum RL (m) <10.0>: "))
      (if (null datum) (setq datum 10.0))
      (setq pts '())
      (while (setq off (getreal "\\nOffset from CL (-L / +R m, Enter to draw): "))
        (setq rl (getreal "\\nGround RL (m): "))
        (if rl
          (setq pts (append pts (list (list (+ (car base) off) (+ (cadr base) (* (- rl datum) 5.0))))))
        )
      )
      (if (>= (length pts) 2)
        (progn
          (entmake
            (append
              (list '(0 . "LWPOLYLINE") '(100 . "AcDbEntity") (cons 8 lyr)
                    '(100 . "AcDbPolyline") (cons 90 (length pts)) '(70 . 0))
              (mapcar '(lambda (p) (list 10 (car p) (cadr p))) pts)
            )
          )
          (princ (strcat "\\n[SurveyPro] Cross section drawn with " (itoa (length pts)) " offsets."))
        )
      )
    )
  )
  (sp:end-cmd)
)

;; 9. Offset Calculation from Alignment
(defun c:SP_OFFSET ( / ent pt foot chn dist drv cross side)
  (setq ent (car (entsel "\\nSelect baseline / alignment curve: ")))
  (if ent
    (while (setq pt (getpoint "\\nPick point to compute Station & Offset (Enter to exit): "))
      (setq foot (vlax-curve-getClosestPointTo ent pt)
            chn  (vlax-curve-getDistAtPoint ent foot)
            dist (distance (list (car pt) (cadr pt)) (list (car foot) (cadr foot)))
            drv  (vlax-curve-getFirstDeriv ent (vlax-curve-getParamAtPoint ent foot))
            cross (- (* (car drv) (- (cadr pt) (cadr foot)))
                     (* (cadr drv) (- (car pt) (car foot))))
            side (if (>= cross 0.0) "LEFT" "RIGHT"))
      (princ (strcat "\\n  Chainage=" (sp:fmt chn) " m  |  Offset=" (sp:fmt dist) " m " side))
    )
  )
  (princ)
)

(princ "\\n[SurveyPro] Survey_Tools.lsp loaded.")
(princ)
`;
}

export function generateRoadEngineeringLsp(): string {
  return `;;; ============================================================================
;;; SurveyPro CAD 2025 — Road Engineering Module (Road_Engineering.lsp)
;;; Chainage, Alignment Stationing, L/R Offsets, XS, L-Section, Superelevation,
;;; Cut/Fill, Volume, and Pavement Quantity Estimation
;;; ============================================================================

(vl-load-com)

;; Format chainage as K+MMM.dd (e.g. 0+020.00)
(defun sp:fmt-ch (m / km remM)
  (setq km (fix (/ m 1000.0))
        remM (- m (* km 1000.0)))
  (strcat (itoa km) "+" (if (< remM 100.0) (if (< remM 10.0) "00" "0") "") (rtos remM 2 2))
)

;; 1. Chainage Generation along alignment
(defun c:SP_CHAINAGE ( / ent step len cur pt drv ang norm lyr pA pB)
  (sp:begin-cmd)
  (setq lyr (sp:ensure-layer "CHAINAGE" 2)
        ent (car (entsel "\\nSelect road centerline alignment: ")))
  (if ent
    (progn
      (setq step (getreal "\\nChainage interval (m) <20.0>: "))
      (if (or (null step) (<= step 0.0)) (setq step 20.0))
      (setq len (vlax-curve-getDistAtParam ent (vlax-curve-getEndParam ent))
            cur 0.0)
      (while (<= cur len)
        (setq pt   (vlax-curve-getPointAtDist ent cur)
              drv  (vlax-curve-getFirstDeriv ent (vlax-curve-getParamAtDist ent cur))
              ang  (atan (cadr drv) (car drv))
              norm (+ ang (/ pi 2.0))
              pA   (polar pt norm (* *SP:TEXT-HT* 0.8))
              pB   (polar pt (+ norm pi) (* *SP:TEXT-HT* 0.8)))
        (entmake (list '(0 . "LINE") (cons 8 lyr) (cons 10 pA) (cons 11 pB)))
        (sp:make-text (polar pt norm (* *SP:TEXT-HT* 1.4)) (sp:fmt-ch cur) *SP:TEXT-HT* norm lyr)
        (setq cur (+ cur step))
      )
      (princ (strcat "\\n[SurveyPro] Chainage labeled to " (sp:fmt-ch len) " at " (rtos step 2 1) "m intervals."))
    )
  )
  (sp:end-cmd)
)

;; 2. Alignment Stationing (Major & Minor)
(defun c:SP_ALIGN_STATION () (c:SP_CHAINAGE))

;; 3. Left Offset Polyline
(defun c:SP_LEFT_OFFSET ( / ent off lyr obj res)
  (sp:begin-cmd)
  (setq lyr (sp:ensure-layer "ROAD_OFFSET" 6)
        ent (car (entsel "\\nSelect centerline alignment: ")))
  (if ent
    (progn
      (setq off (getreal "\\nLeft offset distance (m) <3.5>: "))
      (if (or (null off) (<= off 0.0)) (setq off 3.5))
      (setq obj (vlax-ename->vla-object ent))
      (setq res (vl-catch-all-apply 'vla-Offset (list obj (abs off))))
      (if (not (vl-catch-all-error-p res))
        (foreach o (vlax-safearray->list (vlax-variant-value res))
          (vla-put-Layer o lyr)
        )
      )
      (princ (strcat "\\n[SurveyPro] Created LEFT offset at " (sp:fmt off) " m on " lyr))
    )
  )
  (sp:end-cmd)
)

;; 4. Right Offset Polyline
(defun c:SP_RIGHT_OFFSET ( / ent off lyr obj res)
  (sp:begin-cmd)
  (setq lyr (sp:ensure-layer "ROAD_OFFSET" 6)
        ent (car (entsel "\\nSelect centerline alignment: ")))
  (if ent
    (progn
      (setq off (getreal "\\nRight offset distance (m) <3.5>: "))
      (if (or (null off) (<= off 0.0)) (setq off 3.5))
      (setq obj (vlax-ename->vla-object ent))
      (setq res (vl-catch-all-apply 'vla-Offset (list obj (* -1.0 (abs off)))))
      (if (not (vl-catch-all-error-p res))
        (foreach o (vlax-safearray->list (vlax-variant-value res))
          (vla-put-Layer o lyr)
        )
      )
      (princ (strcat "\\n[SurveyPro] Created RIGHT offset at " (sp:fmt off) " m on " lyr))
    )
  )
  (sp:end-cmd)
)

;; 5. Typical Road Cross Section
(defun c:SP_ROAD_XS ( / base cw sh cmb hw pts lyr)
  (sp:begin-cmd)
  (setq lyr  (sp:ensure-layer "XS_SECTION" 5)
        base (getpoint "\\nPick insertion point for typical cross-section: "))
  (if base
    (progn
      (setq cw  (getreal "\\nCarriageway width (m) <7.0>: "))
      (if (or (null cw) (<= cw 0.0)) (setq cw 7.0))
      (setq sh  (getreal "\\nShoulder width each side (m) <1.5>: "))
      (if (or (null sh) (< sh 0.0)) (setq sh 1.5))
      (setq cmb (getreal "\\nCrown camber (%) <2.5>: "))
      (if (null cmb) (setq cmb 2.5))
      (setq hw (/ cw 2.0)
            dropE (* hw (/ cmb 100.0))
            dropS (* (+ hw sh) (/ (+ cmb 1.0) 100.0))
            pts (list
                  (list (- (car base) (+ hw sh)) (- (cadr base) dropS))
                  (list (- (car base) hw)        (- (cadr base) dropE))
                  (list (car base)               (cadr base))
                  (list (+ (car base) hw)        (- (cadr base) dropE))
                  (list (+ (car base) (+ hw sh)) (- (cadr base) dropS))))
      (entmake
        (append
          (list '(0 . "LWPOLYLINE") '(100 . "AcDbEntity") (cons 8 lyr)
                '(100 . "AcDbPolyline") (cons 90 (length pts)) '(70 . 0))
          (mapcar '(lambda (p) (list 10 (car p) (cadr p))) pts)
        )
      )
      (sp:make-text (list (- (car base) hw) (+ (cadr base) *SP:TEXT-HT*))
                    (strcat "CW=" (rtos cw 2 2) "m  SH=" (rtos sh 2 2) "m  Camber=" (rtos cmb 2 1) "%")
                    *SP:TEXT-HT* 0.0 lyr)
    )
  )
  (sp:end-cmd)
)

;; 6. Highway L-Section
(defun c:SP_LSECTION () (c:SP_PROFILE))

;; 7. Road Profile (Vertical Curve Grade Check)
(defun c:SP_ROAD_PROFILE ( / g1 g2 len kVal)
  (setq g1  (getreal "\\nIncoming grade g1 (%): ")
        g2  (getreal "\\nOutgoing grade g2 (%): ")
        len (getreal "\\nVertical curve length L (m): "))
  (if (and g1 g2 len (> len 0.0))
    (progn
      (setq a (abs (- g1 g2))
            kVal (if (> a 0.0001) (/ len a) 0.0))
      (princ (strcat "\\n  Algebraic Difference A = " (rtos a 2 2) "%  |  K-Value = " (rtos kVal 2 2) " m/%"))
    )
  )
  (princ)
)

;; 8. Superelevation Calculator
(defun c:SP_SUPERELEV ( / spd rad fmax emax eReq eDes)
  (setq spd  (getreal "\\nDesign Speed V (km/h) <80>: "))
  (if (null spd) (setq spd 80.0))
  (setq rad  (getreal "\\nCurve Radius R (m) <250>: "))
  (if (or (null rad) (<= rad 0.0)) (setq rad 250.0))
  (setq fmax 0.15 emax 0.07
        eReq (- (/ (* spd spd) (* 127.0 rad)) fmax)
        eDes (max 0.025 (min emax eReq)))
  (princ
    (strcat
      "\\n--- SurveyPro Superelevation ---"
      "\\n  Equilibrium e = " (rtos (* 100.0 eReq) 2 2) "%"
      "\\n  Design e      = " (rtos (* 100.0 eDes) 2 2) "% (capped 2.5%-7.0%)"
    )
  )
  (princ)
)

;; 9. Earthwork Average End Area
(defun c:SP_EARTHWORK ( / a1 a2 dist vol)
  (setq a1   (getreal "\\nSection Area A1 (m2): ")
        a2   (getreal "\\nSection Area A2 (m2): ")
        dist (getreal "\\nStation spacing L (m) <20>: "))
  (if (and a1 a2 dist)
    (progn
      (setq vol (* 0.5 (+ a1 a2) dist))
      (princ (strcat "\\n  Average End Area Volume = " (rtos vol 2 3) " m3"))
    )
  )
  (princ)
)

;; 10. Cut and Fill Calculation
(defun c:SP_CUT_FILL ( / egl frl diff)
  (setq egl (getreal "\\nExisting Ground Level EGL (m): ")
        frl (getreal "\\nProposed Formation Level FRL (m): "))
  (if (and egl frl)
    (progn
      (setq diff (- frl egl))
      (if (>= diff 0.0)
        (princ (strcat "\\n  FILL depth = " (sp:fmt diff) " m"))
        (princ (strcat "\\n  CUT depth  = " (sp:fmt (abs diff)) " m"))
      )
    )
  )
  (princ)
)

;; 11. Prismoidal Volume Calculation
(defun c:SP_VOLUME ( / a1 am a2 dist vol)
  (setq a1   (getreal "\\nStart Area A1 (m2): ")
        am   (getreal "\\nMid Area Am (m2): ")
        a2   (getreal "\\nEnd Area A2 (m2): ")
        dist (getreal "\\nLength L (m): "))
  (if (and a1 am a2 dist)
    (progn
      (setq vol (* (/ dist 6.0) (+ a1 (* 4.0 am) a2)))
      (princ (strcat "\\n  Prismoidal Volume = " (rtos vol 2 3) " m3"))
    )
  )
  (princ)
)

;; 12. Road Quantity Estimation
(defun c:SP_ROAD_QTY ( / len wid thk area vol)
  (setq len (getreal "\\nRoad length (m): ")
        wid (getreal "\\nLayer width (m): ")
        thk (getreal "\\nCompacted layer thickness (m): "))
  (if (and len wid thk)
    (progn
      (setq area (* len wid)
            vol  (* area thk))
      (princ (strcat "\\n  Surface Area = " (rtos area 2 2) " m2  |  Layer Volume = " (rtos vol 2 3) " m3"))
    )
  )
  (princ)
)

(princ "\\n[SurveyPro] Road_Engineering.lsp loaded.")
(princ)
`;
}

export function generateCadAutomationLsp(): string {
  return `;;; ============================================================================
;;; SurveyPro CAD 2025 — CAD Automation Module (CAD_Automation.lsp)
;;; Join Lines, Polyline Tools, Layers, Blocks, Text Align, Numbering, QC
;;; ============================================================================

(vl-load-com)

;; 1. Join Lines into continuous LWPolyline
(defun c:SP_JOIN_LINES ( / ss fuzz)
  (sp:begin-cmd)
  (setq ss (ssget '((0 . "LINE,ARC,LWPOLYLINE"))))
  (if ss
    (progn
      (setq fuzz (getreal "\\nJoin fuzz distance (m) <0.01>: "))
      (if (null fuzz) (setq fuzz 0.01))
      (vl-cmdf "_.PEDIT" "_M" ss "" "_Y" "_J" fuzz "")
      (princ (strcat "\\n[SurveyPro] Joined " (itoa (sslength ss)) " entities."))
    )
  )
  (sp:end-cmd)
)

;; 2. Polyline Utility Info
(defun c:SP_PLINE_TOOLS ( / ent len cnt closed)
  (setq ent (car (entsel "\\nSelect polyline: ")))
  (if (and ent (wcmatch (cdr (assoc 0 (entget ent))) "*POLYLINE"))
    (progn
      (setq len    (vlax-curve-getDistAtParam ent (vlax-curve-getEndParam ent))
            cnt    (fix (1+ (vlax-curve-getEndParam ent)))
            closed (if (vlax-curve-isClosed ent) "Closed" "Open"))
      (princ (strcat "\\n  Polyline: " closed " | Vertices=" (itoa cnt) " | Length=" (sp:fmt len) " m"))
    )
    (princ "\\n[SurveyPro] Selected object is not a polyline.")
  )
  (princ)
)

;; 3. Layer Manager Setup
(defun c:SP_LAYER_MGR ()
  (sp:init-layers)
  (princ (strcat "\\n[SurveyPro] All standard layers initialized with prefix '" *SP:LAYER-PREFIX* "'."))
  (princ)
)

;; 4. Block Manager — creates standard benchmark marker block if absent
(defun c:SP_BLOCK_MGR ( / bname)
  (sp:begin-cmd)
  (setq bname "SP_BM_MARKER")
  (if (not (tblsearch "BLOCK" bname))
    (progn
      (entmake (list '(0 . "BLOCK") (cons 2 bname) '(70 . 0) '(10 0.0 0.0 0.0)))
      (entmake '((0 . "CIRCLE") (10 0.0 0.0 0.0) (40 . 0.6)))
      (entmake '((0 . "LINE") (10 -1.0 0.0 0.0) (11 1.0 0.0 0.0)))
      (entmake '((0 . "LINE") (10 0.0 -1.0 0.0) (11 0.0 1.0 0.0)))
      (entmake '((0 . "ENDBLK")))
      (princ "\\n[SurveyPro] Created standard block SP_BM_MARKER.")
    )
    (princ "\\n[SurveyPro] Block SP_BM_MARKER is already defined.")
  )
  (sp:end-cmd)
)

;; 5. Text Alignment (Vertical X align)
(defun c:SP_TEXT_ALIGN ( / ss refPt targetX i ed pt)
  (sp:begin-cmd)
  (setq ss (ssget '((0 . "TEXT"))))
  (if (and ss (setq refPt (getpoint "\\nPick alignment X reference point: ")))
    (progn
      (setq targetX (car refPt) i 0)
      (while (< i (sslength ss))
        (setq ed (entget (ssname ss i))
              pt (cdr (assoc 10 ed)))
        (entmod (subst (cons 10 (list targetX (cadr pt) (caddr pt))) (assoc 10 ed) ed))
        (setq i (1+ i))
      )
      (princ (strcat "\\n[SurveyPro] Aligned " (itoa (sslength ss)) " TEXT entities."))
    )
  )
  (sp:end-cmd)
)

;; 6. Automatic Numbering
(defun c:SP_AUTO_NUM ( / pfx num pt lyr)
  (sp:begin-cmd)
  (setq lyr (sp:ensure-layer "POINT_TEXT" 2)
        pfx (getstring T "\\nPrefix <P>: "))
  (if (= pfx "") (setq pfx "P"))
  (setq num (getint "\\nStarting number <1>: "))
  (if (null num) (setq num 1))
  (while (setq pt (getpoint (strcat "\\nPick location for " pfx (itoa num) " (Enter to stop): ")))
    (sp:make-text pt (strcat pfx (itoa num)) *SP:TEXT-HT* 0.0 lyr)
    (setq num (1+ num))
  )
  (sp:end-cmd)
)

;; 7. Point Renumbering
(defun c:SP_RENUMBER ( / ss pfx num i ed)
  (sp:begin-cmd)
  (setq ss (ssget '((0 . "TEXT"))))
  (if ss
    (progn
      (setq pfx (getstring T "\\nNew prefix <P>: "))
      (if (= pfx "") (setq pfx "P"))
      (setq num (getint "\\nStarting number <1>: "))
      (if (null num) (setq num 1))
      (setq i 0)
      (while (< i (sslength ss))
        (setq ed (entget (ssname ss i)))
        (entmod (subst (cons 1 (strcat pfx (itoa num))) (assoc 1 ed) ed))
        (setq num (1+ num) i (1+ i))
      )
      (princ (strcat "\\n[SurveyPro] Renumbered " (itoa (sslength ss)) " labels."))
    )
  )
  (sp:end-cmd)
)

;; 8. Duplicate Point Detection
(defun c:SP_DUP_DETECT ( / ss tol pts i j p1 p2 hits lyr)
  (sp:begin-cmd)
  (setq lyr (sp:ensure-layer "QC_DUPLICATES" 1)
        ss  (ssget "X" '((0 . "POINT"))))
  (if ss
    (progn
      (setq tol (getreal "\\nDuplicate XY tolerance (m) <0.05>: "))
      (if (or (null tol) (<= tol 0.0)) (setq tol 0.05))
      (setq pts '() i 0 hits 0)
      (while (< i (sslength ss))
        (setq pts (cons (cdr (assoc 10 (entget (ssname ss i)))) pts)
              i (1+ i))
      )
      (setq i 0)
      (while (< i (length pts))
        (setq p1 (nth i pts) j (1+ i))
        (while (< j (length pts))
          (setq p2 (nth j pts))
          (if (< (distance (list (car p1) (cadr p1)) (list (car p2) (cadr p2))) tol)
            (progn
              (entmake (list '(0 . "CIRCLE") (cons 8 lyr) (cons 10 p2) (cons 40 (* *SP:TEXT-HT* 1.2))))
              (setq hits (1+ hits))
            )
          )
          (setq j (1+ j))
        )
        (setq i (1+ i))
      )
      (princ (strcat "\\n[SurveyPro QC] Scanned " (itoa (length pts)) " points | Duplicate pairs flagged: " (itoa hits)))
    )
    (princ "\\n[SurveyPro QC] No POINT entities found.")
  )
  (sp:end-cmd)
)

;; 9. Boundary Selection
(defun c:SP_BOUNDARY ( / pt lyr)
  (sp:begin-cmd)
  (setq lyr (sp:ensure-layer "BOUNDARY" 4))
  (setvar "CLAYER" lyr)
  (setq pt (getpoint "\\nPick interior point for boundary polyline: "))
  (if pt
    (vl-cmdf "_.-BOUNDARY" pt "")
  )
  (sp:end-cmd)
)

;; 10. Object Cleanup
(defun c:SP_CLEANUP ( / ss i ent ed p1 p2 delCnt)
  (sp:begin-cmd)
  (setq ss (ssget "X" '((0 . "LINE"))) delCnt 0)
  (if ss
    (progn
      (setq i 0)
      (while (< i (sslength ss))
        (setq ent (ssname ss i)
              ed  (entget ent)
              p1  (cdr (assoc 10 ed))
              p2  (cdr (assoc 11 ed)))
        (if (< (distance p1 p2) 1e-6)
          (progn (entdel ent) (setq delCnt (1+ delCnt)))
        )
        (setq i (1+ i))
      )
    )
  )
  (vl-cmdf "_.-PURGE" "_ALL" "*" "_N")
  (princ (strcat "\\n[SurveyPro Cleanup] Removed " (itoa delCnt) " zero-length lines and purged unused defs."))
  (sp:end-cmd)
)

(princ "\\n[SurveyPro] CAD_Automation.lsp loaded.")
(princ)
`;
}

export function generateExportImportLsp(): string {
  return `;;; ============================================================================
;;; SurveyPro CAD 2025 — Import / Export Module (Export_Import.lsp)
;;; CSV, Excel-CSV, DXF, WGS84 Google Earth KML, and KMZ archive generation
;;; ============================================================================

(vl-load-com)

;; 1. Import CSV / Excel-CSV (P, E, N, Z, D)
(defun c:SP_IMP_CSV ( / fname fh line parts pid e n z d cnt lyrPt lyrTxt)
  (sp:begin-cmd)
  (setq fname (getfiled "Import Survey CSV (P,E,N,Z,D)" "" "csv;txt" 4))
  (if (and fname (setq fh (open fname "r")))
    (progn
      (setq lyrPt  (sp:ensure-layer "SURVEY_PTS" 3)
            lyrTxt (sp:ensure-layer "POINT_TEXT" 2)
            cnt 0)
      (while (setq line (read-line fh))
        (if (> (strlen line) 3)
          (progn
            (setq parts (sp:split-csv line ","))
            (if (>= (length parts) 4)
              (progn
                (setq pid (nth 0 parts))
                (if (= *SP:COORD-FORMAT* "P,N,E,Z,D")
                  (setq n (atof (nth 1 parts)) e (atof (nth 2 parts)))
                  (setq e (atof (nth 1 parts)) n (atof (nth 2 parts)))
                )
                (setq z (atof (nth 3 parts))
                      d (if (>= (length parts) 5) (nth 4 parts) ""))
                ;; Skip header row automatically when E and N parse as zero
                (if (not (and (= e 0.0) (= n 0.0)))
                  (progn
                    (entmake (list '(0 . "POINT") (cons 8 lyrPt) (cons 10 (list e n z))))
                    (sp:make-text
                      (list (+ e (* *SP:TEXT-HT* 0.5)) (+ n (* *SP:TEXT-HT* 0.5)) z)
                      (strcat pid " " d)
                      *SP:TEXT-HT* 0.0 lyrTxt
                    )
                    (setq cnt (1+ cnt))
                  )
                )
              )
            )
          )
        )
      )
      (close fh)
      (princ (strcat "\\n[SurveyPro] Imported " (itoa cnt) " survey points from " fname))
    )
  )
  (sp:end-cmd)
)

(defun c:SP_IMP_EXCEL () (c:SP_IMP_CSV))

;; 2. Export Selected POINT entities to CSV / Excel-CSV
(defun sp:export-points-csv (isExcel / ss fname fh i pt)
  (sp:begin-cmd)
  (setq ss (ssget '((0 . "POINT"))))
  (if (and ss (setq fname (getfiled "Export Survey Coordinates" "SurveyPro_Points.csv" "csv" 1)))
    (if (setq fh (open fname "w"))
      (progn
        (write-line *SP:COORD-FORMAT* fh)
        (setq i 0)
        (while (< i (sslength ss))
          (setq pt (cdr (assoc 10 (entget (ssname ss i)))))
          (if (= *SP:COORD-FORMAT* "P,N,E,Z,D")
            (write-line (strcat "P" (itoa (1+ i)) "," (sp:fmt (cadr pt)) "," (sp:fmt (car pt)) "," (sp:fmt (caddr pt)) ",SURVEY") fh)
            (write-line (strcat "P" (itoa (1+ i)) "," (sp:fmt (car pt)) "," (sp:fmt (cadr pt)) "," (sp:fmt (caddr pt)) ",SURVEY") fh)
          )
          (setq i (1+ i))
        )
        (close fh)
        (princ (strcat "\\n[SurveyPro] Exported " (itoa (sslength ss)) " points to " fname))
      )
    )
    (princ "\\n[SurveyPro] Export cancelled or no POINT entities selected.")
  )
  (sp:end-cmd)
)

(defun c:SP_EXP_CSV ()    (sp:export-points-csv nil))
(defun c:SP_EXP_EXCEL ()  (sp:export-points-csv T))
(defun c:SP_EXP_COORDS () (sp:export-points-csv nil))

;; 3. Import DXF
(defun c:SP_IMP_DXF ( / fname)
  (sp:begin-cmd)
  (setq fname (getfiled "Select DXF File to Import" "" "dxf" 4))
  (if fname
    (vl-cmdf "_.DXFIN" fname)
  )
  (sp:end-cmd)
)

;; 4. Export DXF (selected objects, 16-digit precision)
(defun c:SP_EXP_DXF ( / ss fname)
  (sp:begin-cmd)
  (setq ss (ssget))
  (if (and ss (setq fname (getfiled "Export Selection to DXF" "SurveyPro_Export.dxf" "dxf" 1)))
    (progn
      (vl-cmdf "_.DXFOUT" fname "_O" ss "" "_V" "2018" 16)
      (princ (strcat "\\n[SurveyPro] Exported DXF: " fname))
    )
  )
  (sp:end-cmd)
)

;; Internal KML writer using real WGS84 inverse UTM
(defun sp:write-kml-file (ss fname / fh i pt ll)
  (if (setq fh (open fname "w"))
    (progn
      (write-line "<?xml version=\\"1.0\\" encoding=\\"UTF-8\\"?>" fh)
      (write-line "<kml xmlns=\\"http://www.opengis.net/kml/2.2\\">" fh)
      (write-line "  <Document>" fh)
      (write-line (strcat "    <name>SurveyPro CAD 2025 Export (Zone " (itoa *SP:UTM-ZONE*) *SP:HEMISPHERE* ")</name>") fh)
      (setq i 0)
      (while (< i (sslength ss))
        (setq pt (cdr (assoc 10 (entget (ssname ss i))))
              ll (sp:utm->latlon (car pt) (cadr pt) *SP:UTM-ZONE* *SP:HEMISPHERE*))
        (write-line "    <Placemark>" fh)
        (write-line (strcat "      <name>P" (itoa (1+ i)) "</name>") fh)
        (write-line (strcat "      <description>E=" (sp:fmt (car pt)) " N=" (sp:fmt (cadr pt)) " Z=" (sp:fmt (caddr pt)) "</description>") fh)
        (write-line (strcat "      <Point><coordinates>" (rtos (cadr ll) 2 8) "," (rtos (car ll) 2 8) "," (rtos (caddr pt) 2 3) "</coordinates></Point>") fh)
        (write-line "    </Placemark>" fh)
        (setq i (1+ i))
      )
      (write-line "  </Document>" fh)
      (write-line "</kml>" fh)
      (close fh)
      T
    )
    nil
  )
)

;; 5. Export Google Earth KML
(defun c:SP_EXP_KML ( / ss fname)
  (sp:begin-cmd)
  (setq ss (ssget '((0 . "POINT"))))
  (if (and ss (setq fname (getfiled "Export Google Earth KML" "SurveyPro_Export.kml" "kml" 1)))
    (if (sp:write-kml-file ss fname)
      (princ (strcat "\\n[SurveyPro] Exported KML with " (itoa (sslength ss)) " placemarks: " fname))
    )
  )
  (sp:end-cmd)
)

;; 6. Export Google Earth KMZ via native Windows PowerShell Compress-Archive
(defun c:SP_EXP_KMZ ( / ss kmzPath tmpKml zipPath psCmd)
  (sp:begin-cmd)
  (setq ss (ssget '((0 . "POINT"))))
  (if (and ss (setq kmzPath (getfiled "Export Google Earth KMZ" "SurveyPro_Export.kmz" "kmz" 1)))
    (progn
      (setq tmpKml  (strcat (vl-filename-directory kmzPath) "\\\\doc.kml")
            zipPath (strcat (vl-filename-directory kmzPath) "\\\\sp_kmz_temp.zip"))
      (if (sp:write-kml-file ss tmpKml)
        (progn
          (setq psCmd (strcat "powershell -NoProfile -Command \\"Compress-Archive -LiteralPath '"
                              tmpKml "' -DestinationPath '" zipPath "' -Force; Move-Item -Force '"
                              zipPath "' '" kmzPath "'; Remove-Item -Force '" tmpKml "'\\""))
          (startapp "cmd.exe" (strcat "/c " psCmd))
          (princ (strcat "\\n[SurveyPro] KMZ packaging started: " kmzPath))
        )
      )
    )
  )
  (sp:end-cmd)
)

(princ "\\n[SurveyPro] Export_Import.lsp loaded.")
(princ)
`;
}

export function generateAllLispModules(config: SurveyProConfig): Record<LispModuleFile, string> {
  return {
    'SurveyPro_Main.lsp': generateMainLsp(config),
    'SurveyPro_Startup.lsp': generateStartupLsp(config),
    'SurveyPro_Tools/Coordinate_Tools.lsp': generateCoordinateToolsLsp(),
    'SurveyPro_Tools/Survey_Tools.lsp': generateSurveyToolsLsp(),
    'SurveyPro_Tools/Road_Engineering.lsp': generateRoadEngineeringLsp(),
    'SurveyPro_Tools/CAD_Automation.lsp': generateCadAutomationLsp(),
    'SurveyPro_Tools/Export_Import.lsp': generateExportImportLsp(),
  };
}

/**
 * Checks balanced parentheses outside AutoLISP comments (;) and double-quoted strings.
 */
export function checkLispParenBalance(source: string): { balanced: boolean; depth: number } {
  let depth = 0;
  let inString = false;
  let inComment = false;
  let escaped = false;

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (inComment) {
      if (ch === '\n') inComment = false;
      continue;
    }
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === ';') {
      inComment = true;
    } else if (ch === '"') {
      inString = true;
    } else if (ch === '(') {
      depth++;
    } else if (ch === ')') {
      depth--;
      if (depth < 0) return { balanced: false, depth };
    }
  }
  return { balanced: depth === 0 && !inString, depth };
}
