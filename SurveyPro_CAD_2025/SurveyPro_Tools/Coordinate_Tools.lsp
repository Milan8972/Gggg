;;; ============================================================================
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
  (strcat (itoa d) "d " (itoa m) "' " (rtos s 2 1) "\"")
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
  (princ "\nPick points to display E, N, Z (Enter/ESC to stop):")
  (while (setq pt (getpoint "\nPoint: "))
    (princ (strcat "\n  E=" (sp:fmt (car pt)) "  N=" (sp:fmt (cadr pt)) "  Z=" (sp:fmt (caddr pt)) " m"))
  )
  (princ)
)

;; 2. Create Survey Point (P, E, N, Z, D)
(defun c:SP_PT_CREATE ( / pid desc pt zval lyrPt lyrTxt)
  (sp:begin-cmd)
  (setq lyrPt  (sp:ensure-layer "SURVEY_PTS" 3)
        lyrTxt (sp:ensure-layer "POINT_TEXT" 2))
  (setq pid (getstring T "\nPoint ID <P1>: "))
  (if (= pid "") (setq pid "P1"))
  (setq desc (getstring T "\nDescription <SURVEY>: "))
  (if (= desc "") (setq desc "SURVEY"))
  (setq pt (getpoint "\nPick point location: "))
  (if pt
    (progn
      (setq zval (getreal (strcat "\nElevation Z (m) <" (sp:fmt (caddr pt)) ">: ")))
      (if (null zval) (setq zval (caddr pt)))
      (entmake (list '(0 . "POINT") (cons 8 lyrPt) (cons 10 (list (car pt) (cadr pt) zval))))
      (sp:make-text
        (list (+ (car pt) (* *SP:TEXT-HT* 0.6)) (+ (cadr pt) (* *SP:TEXT-HT* 0.6)) zval)
        (strcat pid "  RL=" (sp:fmt zval) "  " desc)
        *SP:TEXT-HT*
        0.0
        lyrTxt
      )
      (princ (strcat "\n[Created] " pid "," (sp:fmt (car pt)) "," (sp:fmt (cadr pt)) "," (sp:fmt zval) "," desc))
    )
  )
  (sp:end-cmd)
)

;; 3. Distance Calculator (2D / 3D / Grade / Bearing)
(defun c:SP_DIST ( / p1 p2 de dn dz dh ds gr az)
  (setq p1 (getpoint "\nPick first point: "))
  (if p1
    (progn
      (setq p2 (getpoint p1 "\nPick second point: "))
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
              "\n--- SurveyPro Distance Result ---"
              "\n  dE=" (sp:fmt de) " m  dN=" (sp:fmt dn) " m  dZ=" (sp:fmt dz) " m"
              "\n  Horizontal=" (sp:fmt dh) " m  Slope=" (sp:fmt ds) " m  Grade=" (rtos gr 2 2) "%"
              "\n  Azimuth=" (sp:deg->dms az) "  Bearing=" (sp:quad-bearing az)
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
  (setq ent (car (entsel "\nSelect closed polyline: ")))
  (if (and ent (vlax-curve-isClosed ent))
    (progn
      (setq areaM2 (vlax-curve-getArea ent)
            perim  (vlax-curve-getDistAtParam ent (vlax-curve-getEndParam ent)))
      (princ
        (strcat
          "\n--- SurveyPro Area Result ---"
          "\n  Area      = " (rtos areaM2 2 3) " m2"
          "\n  Hectares  = " (rtos (/ areaM2 10000.0) 2 5) " ha"
          "\n  Acres     = " (rtos (/ areaM2 4046.8564) 2 5) " ac"
          "\n  Perimeter = " (rtos perim 2 3) " m"
        )
      )
    )
    (princ "\n[SurveyPro] Please select a valid closed polyline or curve.")
  )
  (sp:end-cmd)
)

;; 5. Point Coordinate Callout
(defun c:SP_PT_COORD ( / pt ans lyr)
  (sp:begin-cmd)
  (setq pt (getpoint "\nPick point for coordinates: "))
  (if pt
    (progn
      (princ (strcat "\n  E=" (sp:fmt (car pt)) "  N=" (sp:fmt (cadr pt)) "  Z=" (sp:fmt (caddr pt))))
      (initget "Yes No")
      (setq ans (getkword "\nPlace coordinate label in drawing? [Yes/No] <Yes>: "))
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
  (setq tot 0.0 p1 (getpoint "\nStart point: "))
  (while (and p1 (setq p2 (getpoint p1 "\nNext point (Enter to finish): ")))
    (setq seg (distance (list (car p1) (cadr p1)) (list (car p2) (cadr p2)))
          tot (+ tot seg))
    (princ (strcat "\n  Segment=" (sp:fmt seg) " m  |  Cumulative=" (sp:fmt tot) " m"))
    (setq p1 p2)
  )
  (princ (strcat "\n[Total Distance] " (sp:fmt tot) " m"))
  (princ)
)

;; 7. Bearing & Azimuth
(defun c:SP_BEARING ( / p1 p2 az)
  (setq p1 (getpoint "\nFrom point: "))
  (if (and p1 (setq p2 (getpoint p1 "\nTo point: ")))
    (progn
      (setq az (sp:azimuth-deg p1 p2))
      (princ
        (strcat
          "\n  Quadrant Bearing : " (sp:quad-bearing az)
          "\n  Whole-Circle Az  : " (sp:deg->dms az)
          "\n  Back Azimuth     : " (sp:deg->dms (+ az 180.0))
          "\n  Distance         : " (sp:fmt (distance (list (car p1) (cadr p1)) (list (car p2) (cadr p2)))) " m"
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
  (setq mode (getkword "\nConversion [UTMtoLL/LLtoUTM] <UTMtoLL>: "))
  (if (= mode "LLtoUTM")
    (progn
      (setq lat (getreal "\nLatitude (decimal deg): ")
            lon (getreal "\nLongitude (decimal deg): "))
      (if (and lat lon)
        (progn
          (setq res (sp:latlon->utm lat lon *SP:UTM-ZONE*))
          (princ (strcat "\n  Zone " (itoa *SP:UTM-ZONE*) (caddr res)
                         "  E=" (sp:fmt (car res)) " m  N=" (sp:fmt (cadr res)) " m"))
        )
      )
    )
    (progn
      (setq pt (getpoint "\nPick UTM point: "))
      (if pt
        (progn
          (setq ll (sp:utm->latlon (car pt) (cadr pt) *SP:UTM-ZONE* *SP:HEMISPHERE*))
          (princ (strcat "\n  WGS84 Lat=" (rtos (car ll) 2 7) "  Lon=" (rtos (cadr ll) 2 7)))
        )
      )
    )
  )
  (princ)
)

;; 9. UTM Zone Reprojection
(defun c:SP_UTM_ZONE_CONV ( / pt tz ll out)
  (setq pt (getpoint "\nPick point in current UTM zone: "))
  (if pt
    (progn
      (setq tz (getint (strcat "\nTarget UTM Zone (1-60) <" (itoa *SP:UTM-ZONE*) ">: ")))
      (if (and tz (>= tz 1) (<= tz 60))
        (progn
          (setq ll  (sp:utm->latlon (car pt) (cadr pt) *SP:UTM-ZONE* *SP:HEMISPHERE*)
                out (sp:latlon->utm (car ll) (cadr ll) tz))
          (princ
            (strcat
              "\n  Source Zone " (itoa *SP:UTM-ZONE*) *SP:HEMISPHERE* ": E=" (sp:fmt (car pt)) " N=" (sp:fmt (cadr pt))
              "\n  Target Zone " (itoa tz) (caddr out) ": E=" (sp:fmt (car out)) " N=" (sp:fmt (cadr out))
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
      (princ (strcat "\n[SurveyPro] Labeled " (itoa (sslength ss)) " survey points."))
    )
    (princ "\n[SurveyPro] No POINT entities selected.")
  )
  (sp:end-cmd)
)

(princ "\n[SurveyPro] Coordinate_Tools.lsp loaded.")
(princ)
