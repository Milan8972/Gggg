;;; ============================================================================
;;; SurveyPro CAD 2025 — Master Controller (SurveyPro_Main.lsp)
;;; Compatibility : AutoCAD 2025 (Windows 10/11, 64-bit)
;;; Coordinate    : P,E,N,Z,D | System: UTM Zone 45N (WGS84)
;;; Units         : Meters | Precision: 3 decimals
;;; ============================================================================

(vl-load-com)

;; Global SurveyPro runtime settings
(setq *SP:VERSION*       "2025.1.0")
(setq *SP:WORKSPACE*     "SURVEYPRO 2025")
(setq *SP:UTM-ZONE*      45)
(setq *SP:HEMISPHERE*    "N")
(setq *SP:DATUM*         "WGS84")
(setq *SP:COORD-FORMAT*  "P,E,N,Z,D")
(setq *SP:DECIMALS*      3)
(setq *SP:LAYER-PREFIX*  "SP_")
(setq *SP:TEXT-HT*       1.50)
(setq *SP:PT-SIZE*       0.80)
(setq *SP:INSTALL-PATH*  "C:\\SurveyPro_CAD_2025")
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
      (princ (strcat "\n[SurveyPro Error] " msg))
      (princ "\n[SurveyPro] Command cancelled.")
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
      ((= ch "\"")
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
  (setq rel (strcat "SurveyPro_Tools\\" fname))
  (cond
    ((findfile rel))
    ((findfile (strcat *SP:INSTALL-PATH* "\\" rel)))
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
  (princ (strcat "\n[SurveyPro CAD 2025] Loaded " (itoa loaded) "/" (itoa (length *SP:MODULES*)) " modules."))
  (if failed
    (princ (strcat "\n[SurveyPro Warning] Missing/failed modules: " (vl-princ-to-string failed)))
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
      "\n========================================================"
      "\n SurveyPro CAD 2025 Ready | Workspace: " *SP:WORKSPACE*
      "\n System: UTM Zone " (itoa *SP:UTM-ZONE*) *SP:HEMISPHERE* " (" *SP:DATUM* ")"
      " | Format: " *SP:COORD-FORMAT* " | Units: Meters"
      "\n Type SP_ABOUT or use the SURVEYPRO Ribbon tabs."
      "\n========================================================"
    )
  )
  (princ)
)

;; Unified settings overview
(defun c:SP_SETTINGS ( / opt)
  (initget "Units Coord Utm Layer Text")
  (setq opt (getkword "\nSurveyPro Settings [Units/Coord/Utm/Layer/Text] <Utm>: "))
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
  (setq dec (getint (strcat "\nDecimal precision (0-6) <" (itoa *SP:DECIMALS*) ">: ")))
  (if (and dec (>= dec 0) (<= dec 6))
    (progn (setq *SP:DECIMALS* dec) (setvar "LUPREC" dec))
  )
  (princ (strcat "\n[SurveyPro] Units set to Meters, Precision = " (itoa *SP:DECIMALS*) "."))
  (princ)
)

(defun c:SP_COORD_SETTINGS ( / kw)
  (initget "PENZD PNEZD")
  (setq kw (getkword (strcat "\nCoordinate format [PENZD/PNEZD] <" (vl-string-translate "," "" *SP:COORD-FORMAT*) ">: ")))
  (if (= kw "PNEZD") (setq *SP:COORD-FORMAT* "P,N,E,Z,D"))
  (if (= kw "PENZD") (setq *SP:COORD-FORMAT* "P,E,N,Z,D"))
  (princ (strcat "\n[SurveyPro] Active coordinate format: " *SP:COORD-FORMAT*))
  (princ)
)

(defun c:SP_UTM_SETTINGS ( / z h)
  (setq z (getint (strcat "\nUTM Zone (1-60) <" (itoa *SP:UTM-ZONE*) ">: ")))
  (if (and z (>= z 1) (<= z 60)) (setq *SP:UTM-ZONE* z))
  (initget "N S")
  (setq h (getkword (strcat "\nHemisphere [N/S] <" *SP:HEMISPHERE* ">: ")))
  (if h (setq *SP:HEMISPHERE* h))
  (princ (strcat "\n[SurveyPro] Active UTM: Zone " (itoa *SP:UTM-ZONE*) *SP:HEMISPHERE* " (" *SP:DATUM* ")"))
  (princ)
)

(defun c:SP_LAYER_SETTINGS ( / pfx)
  (setq pfx (getstring (strcat "\nLayer prefix <" *SP:LAYER-PREFIX* ">: ")))
  (if (and pfx (> (strlen pfx) 0)) (setq *SP:LAYER-PREFIX* pfx))
  (sp:init-layers)
  (princ (strcat "\n[SurveyPro] Standard layers refreshed with prefix: " *SP:LAYER-PREFIX*))
  (princ)
)

(defun c:SP_TEXT_SETTINGS ( / th ps)
  (setq th (getreal (strcat "\nText height (m) <" (rtos *SP:TEXT-HT* 2 2) ">: ")))
  (if (and th (> th 0.0)) (setq *SP:TEXT-HT* th))
  (setq ps (getreal (strcat "\nPoint marker size (m) <" (rtos *SP:PT-SIZE* 2 2) ">: ")))
  (if (and ps (> ps 0.0)) (setq *SP:PT-SIZE* ps))
  (princ (strcat "\n[SurveyPro] Text=" (rtos *SP:TEXT-HT* 2 2) "m, Marker=" (rtos *SP:PT-SIZE* 2 2) "m."))
  (princ)
)

(defun c:SP_ABOUT ()
  (alert
    (strcat
      "SurveyPro CAD 2025 (v" *SP:VERSION* ")\n"
      "Workspace: " *SP:WORKSPACE* "\n"
      "Coordinate Format: " *SP:COORD-FORMAT* "\n"
      "UTM System: Zone " (itoa *SP:UTM-ZONE*) *SP:HEMISPHERE* " (" *SP:DATUM* ")\n"
      "Units: Meters | Precision: " (itoa *SP:DECIMALS*) " decimals\n"
      "Layer Prefix: " *SP:LAYER-PREFIX* "\n"
      "Registered Tools: 60 Ribbon Commands"
    )
  )
  (princ)
)

;; ----------------------------------------------------------------
;; SurveyPro CAD 2025 Command Shortcuts (Auto-generated)
;; Shortcut Mode: Safe Prefix (Zero Native Conflicts)
;; ----------------------------------------------------------------
(defun c:SPMAIN () (c:SP_MAIN))
(defun c:SPCD () (c:SP_COORD_DISP))
(defun c:SPPC () (c:SP_PT_CREATE))
(defun c:SPPD () (c:SP_DIST))
(defun c:SPPA () (c:SP_AREA))
(defun c:SPSET () (c:SP_SETTINGS))
(defun c:SPPE () (c:SP_PT_COORD))
(defun c:SPP2P () (c:SP_P2P_DIST))
(defun c:SPBE () (c:SP_BEARING))
(defun c:SPAZ () (c:SP_AZIMUTH))
(defun c:SPCONV () (c:SP_COORD_CONV))
(defun c:SPUTM () (c:SP_UTM_ZONE_CONV))
(defun c:SPCL () (c:SP_COORD_LABEL))
(defun c:SPEXC () (c:SP_EXP_COORDS))
(defun c:SPTRV () (c:SP_TRAVERSE))
(defun c:SPBW () (c:SP_BOWDITCH))
(defun c:SPTRN () (c:SP_TRANSIT))
(defun c:SPLVL () (c:SP_LEVEL))
(defun c:SPRL () (c:SP_RL_CALC))
(defun c:SPHI () (c:SP_HI_METHOD))
(defun c:SPPRF () (c:SP_PROFILE))
(defun c:SPXS () (c:SP_CROSS_SECTION))
(defun c:SPOF () (c:SP_OFFSET))
(defun c:SPCH () (c:SP_CHAINAGE))
(defun c:SPSTA () (c:SP_ALIGN_STATION))
(defun c:SPLO () (c:SP_LEFT_OFFSET))
(defun c:SPRO () (c:SP_RIGHT_OFFSET))
(defun c:SPRXS () (c:SP_ROAD_XS))
(defun c:SPLSEC () (c:SP_LSECTION))
(defun c:SPRP () (c:SP_ROAD_PROFILE))
(defun c:SPSE () (c:SP_SUPERELEV))
(defun c:SPEW () (c:SP_EARTHWORK))
(defun c:SPCF () (c:SP_CUT_FILL))
(defun c:SPVOL () (c:SP_VOLUME))
(defun c:SPQTY () (c:SP_ROAD_QTY))
(defun c:SPJL () (c:SP_JOIN_LINES))
(defun c:SPPLT () (c:SP_PLINE_TOOLS))
(defun c:SPLM () (c:SP_LAYER_MGR))
(defun c:SPBM () (c:SP_BLOCK_MGR))
(defun c:SPTA () (c:SP_TEXT_ALIGN))
(defun c:SPAN () (c:SP_AUTO_NUM))
(defun c:SPRN () (c:SP_RENUMBER))
(defun c:SPDUP () (c:SP_DUP_DETECT))
(defun c:SPBND () (c:SP_BOUNDARY))
(defun c:SPCLN () (c:SP_CLEANUP))
(defun c:SPIMX () (c:SP_IMP_EXCEL))
(defun c:SPIMC () (c:SP_IMP_CSV))
(defun c:SPEXX () (c:SP_EXP_EXCEL))
(defun c:SPEXC2 () (c:SP_EXP_CSV))
(defun c:SPIDX () (c:SP_IMP_DXF))
(defun c:SPEDX () (c:SP_EXP_DXF))
(defun c:SPKML () (c:SP_EXP_KML))
(defun c:SPKMZ () (c:SP_EXP_KMZ))
(defun c:SPUN () (c:SP_UNIT_SETTINGS))
(defun c:SPCS () (c:SP_COORD_SETTINGS))
(defun c:SPUS () (c:SP_UTM_SETTINGS))
(defun c:SPLS () (c:SP_LAYER_SETTINGS))
(defun c:SPTS () (c:SP_TEXT_SETTINGS))
(defun c:SPLOAD () (c:SP_LOAD_ALL))
(defun c:SPABT () (c:SP_ABOUT))

(princ "\n[SurveyPro CAD 2025] Master controller loaded. Run SP_MAIN to initialize.")
(princ)
