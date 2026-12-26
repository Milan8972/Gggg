;;; ============================================================================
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
      (princ (strcat "\n[SurveyPro] Imported " (itoa cnt) " survey points from " fname))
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
        (princ (strcat "\n[SurveyPro] Exported " (itoa (sslength ss)) " points to " fname))
      )
    )
    (princ "\n[SurveyPro] Export cancelled or no POINT entities selected.")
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
      (princ (strcat "\n[SurveyPro] Exported DXF: " fname))
    )
  )
  (sp:end-cmd)
)

;; Internal KML writer using real WGS84 inverse UTM
(defun sp:write-kml-file (ss fname / fh i pt ll)
  (if (setq fh (open fname "w"))
    (progn
      (write-line "<?xml version=\"1.0\" encoding=\"UTF-8\"?>" fh)
      (write-line "<kml xmlns=\"http://www.opengis.net/kml/2.2\">" fh)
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
      (princ (strcat "\n[SurveyPro] Exported KML with " (itoa (sslength ss)) " placemarks: " fname))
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
      (setq tmpKml  (strcat (vl-filename-directory kmzPath) "\\doc.kml")
            zipPath (strcat (vl-filename-directory kmzPath) "\\sp_kmz_temp.zip"))
      (if (sp:write-kml-file ss tmpKml)
        (progn
          (setq psCmd (strcat "powershell -NoProfile -Command \"Compress-Archive -LiteralPath '"
                              tmpKml "' -DestinationPath '" zipPath "' -Force; Move-Item -Force '"
                              zipPath "' '" kmzPath "'; Remove-Item -Force '" tmpKml "'\""))
          (startapp "cmd.exe" (strcat "/c " psCmd))
          (princ (strcat "\n[SurveyPro] KMZ packaging started: " kmzPath))
        )
      )
    )
  )
  (sp:end-cmd)
)

(princ "\n[SurveyPro] Export_Import.lsp loaded.")
(princ)
