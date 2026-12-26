;;; ============================================================================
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
  (setq ent (car (entsel "\nSelect traverse polyline: ")))
  (if ent
    (progn
      (setq verts (sp:get-poly-verts ent)
            n     (length verts)
            perim 0.0 sumE 0.0 sumN 0.0 i 0)
      (if (>= n 2)
        (progn
          (princ "\n--- Traverse Summary ---")
          (while (< i (1- n))
            (setq p1 (nth i verts)
                  p2 (nth (1+ i) verts)
                  dE (- (car p2) (car p1))
                  dN (- (cadr p2) (cadr p1))
                  len (sqrt (+ (* dE dE) (* dN dN)))
                  perim (+ perim len)
                  sumE (+ sumE dE)
                  sumN (+ sumN dN))
            (princ (strcat "\n  Leg " (itoa (1+ i)) ": L=" (sp:fmt len)
                           " m  dE=" (sp:fmt dE) "  dN=" (sp:fmt dN)
                           "  Az=" (sp:deg->dms (sp:azimuth-deg p1 p2))))
            (setq i (1+ i))
          )
          (setq misc (sqrt (+ (* sumE sumE) (* sumN sumN)))
                prec (if (> misc 0.00001) (fix (/ perim misc)) 9999999))
          (princ (strcat "\n  Perimeter=" (sp:fmt perim) " m | Misclosure=" (sp:fmt misc)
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
  (setq ent (car (entsel "\nSelect closed traverse polyline (open gap allowed): ")))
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
      (princ (strcat "\n[Bowditch] Adjusted " (itoa (length legs)) " legs | ErrE=" (sp:fmt errE)
                     " ErrN=" (sp:fmt errN) " | Drawn on " lyr))
    )
  )
  (sp:end-cmd)
)

;; 3. Transit Rule Adjustment
(defun c:SP_TRANSIT ( / ent verts i n p1 p2 legs sumAbsE sumAbsN errE errN curE curN adjPts lyr)
  (sp:begin-cmd)
  (setq lyr (sp:ensure-layer "TRAVERSE_ADJ" 3))
  (setq ent (car (entsel "\nSelect traverse polyline: ")))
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
      (princ (strcat "\n[Transit Rule] Adjusted " (itoa (length legs)) " legs onto " lyr))
    )
  )
  (sp:end-cmd)
)

;; 4. Level Calculation (Rise & Fall)
(defun c:SP_LEVEL ( / bm prev bs r rl diff sumRise sumFall sumBS sumFS stn)
  (setq bm (getreal "\nStarting Benchmark RL (m): ")
        bs (getreal "\nBacksight (BS) reading (m): "))
  (if (and bm bs)
    (progn
      (setq rl bm prev bs sumBS bs sumFS 0.0 sumRise 0.0 sumFall 0.0 stn 1)
      (while (setq r (getreal (strcat "\nStation " (itoa stn) " Fore/Inter reading (Enter to stop): ")))
        (setq diff (- prev r)
              rl (+ rl diff)
              prev r
              stn (1+ stn))
        (if (>= diff 0.0)
          (setq sumRise (+ sumRise diff))
          (setq sumFall (+ sumFall (abs diff)))
        )
        (princ (strcat "\n  " (if (>= diff 0.0) "Rise=" "Fall=") (sp:fmt (abs diff)) " m  |  RL=" (sp:fmt rl) " m"))
      )
      (setq sumFS prev)
      (princ (strcat "\n[Check] SumRise-SumFall=" (sp:fmt (- sumRise sumFall)) " m | FinalRL-BM=" (sp:fmt (- rl bm)) " m"))
    )
  )
  (princ)
)

;; 5. Single-Setup Reduced Level (RL) Calculation
(defun c:SP_RL_CALC ( / bm bs fs hi rl pt lyr)
  (sp:begin-cmd)
  (setq bm (getreal "\nBenchmark RL (m): ")
        bs (getreal "\nBacksight BS (m): ")
        fs (getreal "\nForesight/IS (m): "))
  (if (and bm bs fs)
    (progn
      (setq hi (+ bm bs) rl (- hi fs))
      (princ (strcat "\n  HI = " (sp:fmt hi) " m  |  Reduced Level (RL) = " (sp:fmt rl) " m"))
      (setq pt (getpoint "\nOptional pick to label RL (Enter to skip): "))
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
  (setq bm (getreal "\nKnown BM RL (m): ")
        bs (getreal "\nBacksight (BS) (m): "))
  (if (and bm bs)
    (progn
      (setq hi (+ bm bs))
      (princ (strcat "\n  Height of Instrument (HI) = " (sp:fmt hi) " m"))
      (while (setq isOrFs (getreal "\nStaff reading IS/FS (Enter to end): "))
        (setq rl (- hi isOrFs))
        (princ (strcat "\n    RL = " (sp:fmt rl) " m"))
      )
    )
  )
  (princ)
)

;; 7. Longitudinal Profile Generation
(defun c:SP_PROFILE ( / base datum ve stn rl pts lyr)
  (sp:begin-cmd)
  (setq lyr (sp:ensure-layer "PROFILE" 4)
        base (getpoint "\nPick profile origin point: "))
  (if base
    (progn
      (setq datum (getreal "\nDatum RL (m) <10.0>: "))
      (if (null datum) (setq datum 10.0))
      (setq ve (getreal "\nVertical Exaggeration <10.0>: "))
      (if (null ve) (setq ve 10.0))
      (setq pts '())
      (while (setq stn (getreal "\nStation Chainage (m, Enter to draw): "))
        (setq rl (getreal "\nGround RL (m): "))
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
          (princ (strcat "\n[SurveyPro] Profile drafted with " (itoa (length pts)) " stations."))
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
        base (getpoint "\nPick cross-section centerline origin: "))
  (if base
    (progn
      (setq datum (getreal "\nDatum RL (m) <10.0>: "))
      (if (null datum) (setq datum 10.0))
      (setq pts '())
      (while (setq off (getreal "\nOffset from CL (-L / +R m, Enter to draw): "))
        (setq rl (getreal "\nGround RL (m): "))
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
          (princ (strcat "\n[SurveyPro] Cross section drawn with " (itoa (length pts)) " offsets."))
        )
      )
    )
  )
  (sp:end-cmd)
)

;; 9. Offset Calculation from Alignment
(defun c:SP_OFFSET ( / ent pt foot chn dist drv cross side)
  (setq ent (car (entsel "\nSelect baseline / alignment curve: ")))
  (if ent
    (while (setq pt (getpoint "\nPick point to compute Station & Offset (Enter to exit): "))
      (setq foot (vlax-curve-getClosestPointTo ent pt)
            chn  (vlax-curve-getDistAtPoint ent foot)
            dist (distance (list (car pt) (cadr pt)) (list (car foot) (cadr foot)))
            drv  (vlax-curve-getFirstDeriv ent (vlax-curve-getParamAtPoint ent foot))
            cross (- (* (car drv) (- (cadr pt) (cadr foot)))
                     (* (cadr drv) (- (car pt) (car foot))))
            side (if (>= cross 0.0) "LEFT" "RIGHT"))
      (princ (strcat "\n  Chainage=" (sp:fmt chn) " m  |  Offset=" (sp:fmt dist) " m " side))
    )
  )
  (princ)
)

(princ "\n[SurveyPro] Survey_Tools.lsp loaded.")
(princ)
