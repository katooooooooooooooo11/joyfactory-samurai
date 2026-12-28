/* 12/18 運営「5言語に対応する」：お客さまが触る侍の写真の画面（タブレット）を、館内案内と同じ5言語に。
   並び・言語の印は館内案内（joyfactory-guide apps/kiosk の LanguageSelectPage）と同じ：ja・en・zh-CN・fr・es
   言語の決め方：① ?lang=（館内案内の埋め込みが渡す） ② この画面で前に選んだ言語（sessionStorage・館内案内と同じく閉じたら消える） ③ 日本語
   スタッフだけが見る所（つなぐ・合言葉・管理）は日本語のまま（12/18 親の決め）
   使い方：HTML は data-t="鍵"（中の文字）・data-ta="鍵"（aria-label）・data-tp="鍵"（placeholder）。JS は JFT.t('鍵', { n:2 }) */
(function(){
  'use strict';
  var LANGS=[{ code:'ja', native:'日本語', short:'JA' },{ code:'en', native:'English', short:'EN' },{ code:'zh-CN', native:'简体中文', short:'ZH' },{ code:'fr', native:'Français', short:'FR' },{ code:'es', native:'Español', short:'ES' }];
  var IX={ ja:0, en:1, 'zh-CN':2, fr:3, es:4 };
  // 鍵: [日本語, English, 简体中文, Français, Español]
  var D={
    title:['侍の写真','Samurai photo','武士照片','Photo samouraï','Foto samurái'],
    back:['もどる','Back','返回','Retour','Atrás'],
    undo:['元に戻す','Undo','撤销','Annuler','Deshacer'],
    redo:['やり直す','Redo','重做','Rétablir','Rehacer'],
    more:['ほかの操作','More','更多','Plus','Más'],
    next:['次へ','Next','下一步','Suivant','Siguiente'],
    resetAll:['全部もどす','Reset all','全部还原','Tout annuler','Restablecer'],
    lostT:['緑の物が消えています','Green items disappeared','绿色物品消失了','Des objets verts ont disparu','Desaparecieron objetos verdes'],
    lostJ:['緑の物を下ろして、もう一度撮ってください','Put down the green items and take the photo again','请放下绿色物品，再拍一次','Posez les objets verts et reprenez la photo','Deja los objetos verdes y vuelve a tomar la foto'],
    eta:['（あと約{s}秒）',' (about {s} s left)','（还需约{s}秒）',' (encore env. {s} s)',' (faltan unos {s} s)'],
    retake:['撮り直す','Retake','重拍','Reprendre','Repetir'],
    goOn:['このまま進む ›','Continue anyway ›','继续 ›','Continuer ›','Continuar ›'],
    qrLead:['リストバンドの QR をカメラにかざしてください','Hold your wristband QR code up to the camera','请将手环上的二维码对准摄像头','Présentez le QR code de votre bracelet à la caméra','Acerca el código QR de tu pulsera a la cámara'],
    qrRead:['QR を読む','Scan QR','扫描二维码','Scanner le QR','Escanear QR'],
    numLead:['QR が読めない時は、バンドの番号を入れてください','If the QR code does not scan, enter your wristband number','无法扫描时，请输入手环上的号码','Si le QR ne passe pas, saisissez le numéro du bracelet','Si no se lee, introduce el número de la pulsera'],
    padDel:['消す','Delete','删除','Effacer','Borrar'],
    padDelA:['1文字消す','Delete one digit','删除一位','Effacer un chiffre','Borrar un dígito'],
    padGo:['開く','Open','打开','Ouvrir','Abrir'],
    shot:['この端末で撮る','Take a photo here','用这台设备拍摄','Prendre une photo ici','Tomar foto aquí'],
    pick:['撮った写真から選ぶ','Choose a photo','从照片中选择','Choisir une photo','Elegir una foto'],
    how1:['頭から足まで、刀の先まで入れて撮る','Fit everything from head to toe, including the sword tip','从头到脚、连刀尖都拍进去','Cadrez de la tête aux pieds, pointe du sabre comprise','Encuadra de la cabeza a los pies, con la punta de la espada'],
    how2:['人のうしろは全部が緑になるように','Keep the whole background green','人物背后要全部是绿色','Le fond derrière la personne doit être entièrement vert','Que todo el fondo detrás sea verde'],
    home:['館内案内にもどる','Back to the guide','返回馆内导览','Retour au guide','Volver a la guía'],
    noPhotoQr:['このリストバンドの写真はまだありません。少し待ってもう一度読むか、下でバンドの番号を入れてください','No photo for this wristband yet. Wait a moment and scan again, or enter the wristband number below','这个手环还没有照片。请稍等再扫一次，或在下方输入手环号码','Pas encore de photo pour ce bracelet. Patientez puis réessayez, ou saisissez le numéro ci-dessous','Aún no hay foto para esta pulsera. Espera y vuelve a escanear, o escribe el número abajo'],
    noPhotoNum:['{n} の写真はまだありません。番号を確かめてください','No photo for {n} yet. Please check the number','{n} 还没有照片。请确认号码','Pas encore de photo pour {n}. Vérifiez le numéro','Aún no hay foto para {n}. Revisa el número'],
    pickT:['この組の写真が {n} 枚あります。デザインする写真を選んでください（{m} 枚まで）','There are {n} photos for your group. Choose the photos to design (up to {m})','您这组有 {n} 张照片。请选择要设计的照片（最多 {m} 张）','Votre groupe a {n} photos. Choisissez celles à créer (jusqu’à {m})','Tu grupo tiene {n} fotos. Elige las fotos para diseñar (hasta {m})'],
    pickAfter:['この組の写真が、あと {n} 枚あります。次にデザインする写真を選んでください','{n} more photos for your group. Choose the next photos to design','您这组还有 {n} 张照片。请选择接下来要设计的照片','Il reste {n} photos. Choisissez les suivantes','Quedan {n} fotos. Elige las siguientes'],
    pickAdd:['足す写真を選んでください（あと {m} 枚まで）','Choose photos to add (up to {m} more)','请选择要添加的照片（还可加 {m} 张）','Choisissez les photos à ajouter ({m} de plus max.)','Elige las fotos que añadir (hasta {m} más)'],
    pickNone:['使う写真を押してください','Tap the photos you want','请点选要使用的照片','Touchez les photos à utiliser','Toca las fotos que quieras'],
    keep:['一時保存','Save','暂存','Garder','Guardar'],
    keepTag:['作りかけ','In progress','制作中','En cours','Sin terminar'],
    contT:['続きから','Continue a design','继续之前的设计','Reprendre une création','Continuar un diseño'],
    freshT:['写真から新しく作る','Start a new design','用照片重新制作','Nouvelle création','Empezar un diseño nuevo'],
    kept:['一時保存しました。同じリストバンドの QR を読むと続きから作れます','Saved. Scan the same wristband QR to continue','已暂存。读取同一手环的二维码即可继续','Enregistré. Scannez le même bracelet pour reprendre','Guardado. Escanea la misma pulsera para continuar'],
    keptMine:['一時保存しました。下のボタンから続きを作れます','Saved. Use the button below to continue','已暂存。可从下方按钮继续','Enregistré. Reprenez avec le bouton ci-dessous','Guardado. Continúa con el botón de abajo'],
    keepNg:['この端末に保存できませんでした。このまま続けて、最後に［保存する］を押してください','Could not save on this device. Please keep going and save at the end','无法保存到此设备。请继续制作并在最后保存','Enregistrement impossible sur cet appareil. Continuez et enregistrez à la fin','No se pudo guardar en este dispositivo. Sigue y guarda al final'],
    drCount:['作りかけ {n} 件。同じリストバンドの QR を読むと続きから作れます','{n} in progress. Scan the same wristband QR to continue','制作中 {n} 件。读取同一手环的二维码即可继续','{n} en cours. Scannez le même bracelet pour reprendre','{n} sin terminar. Escanea la misma pulsera para continuar'],
    drMine:['この端末で撮った写真の続き（{n} 件）','Continue photos taken here ({n})','继续用本机照片制作（{n}）','Reprendre les photos prises ici ({n})','Continuar con fotos tomadas aquí ({n})'],
    usedTag:['作成ずみ','Used','已制作','Déjà utilisée','Ya usada'],
    pickGo:['選んだ {n} 枚でデザインする','Design with {n} selected','用所选的 {n} 张设计','Créer avec {n} photo(s)','Diseñar con {n}'],
    pickAddGo:['選んだ {n} 枚を足す','Add {n} selected','添加所选的 {n} 张','Ajouter {n} photo(s)','Añadir {n}'],
    pickMax:['{m} 枚まで選べます','You can choose up to {m}','最多可选 {m} 张','{m} photos maximum','Máximo {m}'],
    nth:['{n} 枚目','Photo {n}','第 {n} 张','Photo {n}','Foto {n}'],
    close:['閉じる','Close','关闭','Fermer','Cerrar'],
    finish:['終える','Done','完成','Terminer','Listo'],
    noMore:['この組には、ほかの写真がありません','There are no other photos for this group','这组没有其他照片','Aucune autre photo pour ce groupe','No hay más fotos de este grupo'],
    addFail:['写真を足せませんでした','Could not add the photo','无法添加照片','Impossible d’ajouter la photo','No se pudo añadir la foto'],
    readFail:['写真を読めませんでした。もう一度お試しください','Could not load the photo. Please try again','无法读取照片，请重试','Impossible de charger la photo. Réessayez','No se pudo cargar la foto. Inténtalo de nuevo'],
    wRead:['写真を読んでいます','Loading photo','正在读取照片','Chargement de la photo','Cargando foto'],
    wAi:['人の形を見ています','Finding the person','正在识别人物','Détection de la personne','Detectando a la persona'],
    wPc:['会社のパソコンで切り抜いています','Cutting out on our computer','正在用电脑抠图','Détourage sur notre ordinateur','Recortando en nuestro ordenador'],
    wCut:['切り抜いています','Cutting out','正在抠图','Détourage','Recortando'],
    wFin:['仕上げを用意しています','Preparing the design','正在准备设计','Préparation du design','Preparando el diseño'],
    wDone:['できました','Done','完成','Terminé','Listo'],
    wMake:['できあがりを作っています','Creating your photo','正在生成成品','Création de votre photo','Creando tu foto'],
    wSave:['保存の形にしています','Preparing to save','正在准备保存','Préparation de l’enregistrement','Preparando para guardar'],
    wTpl:['テンプレートを読んでいます','Loading the template','正在读取模板','Chargement du modèle','Cargando plantilla'],
    dDesign:['デザイン','Design','设计','Design','Diseño'],
    dColor:['色','Color','颜色','Couleur','Color'],
    dFilter:['フィルター','Filter','滤镜','Filtre','Filtro'],
    dLayer:['レイヤー','Layers','图层','Calques','Capas'],
    dText:['文字','Text','文字','Texte','Texto'],
    dErase:['なぞって消す','Erase people','涂抹删除','Effacer','Borrar'],
    addPhoto:['写真を足す','Add photo','添加照片','+ Photo','+ Foto'],
    addText:['文字を足す','Add text','添加文字','+ Texte','+ Texto'],
    none:['なし','None','无','Aucun','Ninguno'],
    cSun:['朝焼け','Sunrise','朝霞','Aurore','Amanecer'], cEve:['夕空','Dusk','晚霞','Soir','Ocaso'], cRain:['虹','Rainbow','彩虹','Pastel','Pastel'],
    gAll:['すべて','All','全部','Tout','Todo'], gSam:['侍','Samurai','武士','Samouraï','Samurái'], gAd:['ポスター','Poster','海报','Affiche','Póster'], gMag:['雑誌','Magazine','杂志','Magazine','Revista'], gStr:['ストリート','Street','街头','Street','Urbano'], gRet:['レトロ','Retro','复古','Rétro','Retro'], gSim:['シンプル','Simple','简约','Simple','Simple'],
    cV1:['色 1','Color 1','颜色 1','Couleur 1','Color 1'], cV2:['色 2','Color 2','颜色 2','Couleur 2','Color 2'], cV3:['色 3','Color 3','颜色 3','Couleur 3','Color 3'],
    gFam:['家族','Family','家庭','Famille','Familia'], gDuo:['2人','For two','双人','À deux','Para dos'], gKid:['子供','Kids','儿童','Enfants','Niños'],
    cRed:['赤','Red','红','Rouge','Rojo'], cBlue:['青','Blue','蓝','Bleu','Azul'], cGreen:['緑','Green','绿','Vert','Verde'], cWhite:['白','White','白','Blanc','Blanco'], cBlack:['黒','Black','黑','Noir','Negro'],
    nudge:['微調整','Nudge','微调','Ajuster','Ajustar'],
    homePos:['元の位置','Reset position','原位置','Position initiale','Posición inicial'],
    del:['削除','Delete','删除','Supprimer','Eliminar'],
    brush:['消しゴム','Eraser','橡皮擦','Gomme','Borrador'],
    flip:['左右反転','Flip','左右翻转','Retourner','Voltear'],
    editText:['文字を直す','Edit text','修改文字','Modifier','Editar'],
    brE:['消す','Erase','擦除','Effacer','Borrar'],
    brR:['消した所を戻す','Bring back erased parts','恢复擦掉的部分','Restaurer ce qui est effacé','Recuperar lo borrado'],
    brEh:['なぞると消えます','Trace to erase','涂抹即可擦除','Tracez pour effacer','Pasa el dedo para borrar'],
    brRh:['なぞると戻ります（赤い所が消した所）','Trace to bring back (red = erased)','涂抹即可恢复（红色为擦掉的部分）','Tracez pour restaurer (rouge = effacé)','Pasa el dedo para recuperar (rojo = borrado)'],
    brRnone:['まだ消した所はありません','Nothing has been erased yet','还没有擦掉的部分','Rien n’a encore été effacé','Aún no se ha borrado nada'],
    brSize:['太さ','Size','粗细','Taille','Grosor'],
    erMsg:['消したい人を、指でなぞってください','Trace over the person you want to remove','请用手指涂抹要删除的人','Tracez sur la personne à retirer','Pasa el dedo sobre la persona que quieres quitar'],
    erAll:['全員は消せません。消したい人だけをなぞってください','You can’t remove everyone. Trace only the person to remove','不能删除所有人。请只涂抹要删除的人','Impossible de tout retirer. Tracez seulement la personne à retirer','No puedes quitar a todos. Pasa solo sobre quien quieres quitar'],
    erN:['{n}人を消しました','Removed {n}','已删除 {n} 人','{n} retiré(s)','Quitadas: {n}'],
    lyPerson:['人','Person','人物','Personne','Persona'],
    lyPersonN:['人（写真{n}）','Person (photo {n})','人物（照片{n}）','Personne (photo {n})','Persona (foto {n})'],
    lyTitle:['題の字','Title','标题文字','Titre','Título'],
    lyBand:['帯','Band','横幅','Bandeau','Banda'],
    lyBg:['背景','Background','背景','Fond','Fondo'],
    lyWith:['（文字と一緒に動く）','(moves with the title)','（与标题一起移动）','(bouge avec le titre)','(se mueve con el título)'],
    lyHid:['（隠している）','(hidden)','（已隐藏）','(masqué)','(oculto)'],
    lyHide:['{x}を隠す','Hide {x}','隐藏{x}','Masquer {x}','Ocultar {x}'],
    lyShow:['{x}を出す','Show {x}','显示{x}','Afficher {x}','Mostrar {x}'],
    lyDrag:['{x}をつかんで上下に動かす','Drag {x} up or down','拖动{x}上下移动','Faites glisser {x}','Arrastra {x}'],
    txPh:['ここに文字を入れてください','Type your text here','请在这里输入文字','Écrivez votre texte ici','Escribe tu texto aquí'],
    txFont:['字の形','Style','字体','Style','Estilo'],
    txColor:['色','Color','颜色','Couleur','Color'],
    fBold:['太い','Bold','粗体','Gras','Negrita'], fThin:['細い','Thin','细体','Fin','Fina'], fMin:['明朝','Serif','宋体','Serif','Serif'], fFude:['筆','Brush','毛笔','Pinceau','Pincel'],
    txOk:['できた','Done','完成','Terminé','Listo'],
    txMax:['文字は {m} つまでです','Up to {m} texts','最多 {m} 段文字','{m} textes maximum','Máximo {m} textos'],
    scanSave:['スマホで読んで保存','Scan with your phone to save','用手机扫码保存','Scannez pour enregistrer','Escanea para guardar'],
    scanDays:['2週間で消えます','Deleted after 2 weeks','2周后删除','Supprimé après 2 semaines','Se borra en 2 semanas'],
    qrMaking:['QR を作っています…','Creating QR code…','正在生成二维码…','Création du QR…','Creando QR…'],
    qrFail:['QR を作れませんでした。［保存する］を使ってください','Could not create the QR code. Please use [Save]','无法生成二维码，请使用［保存］','QR impossible. Utilisez [Enregistrer]','No se pudo crear el QR. Usa [Guardar]'],
    save:['保存する','Save','保存','Enregistrer','Guardar'],
    kobo:['クリエイト工房に送る','Send to the Create Studio','发送到创作工坊','Envoyer à l’atelier','Enviar al taller'],
    nextGuest:['次のお客さまへ','Next guest','下一位客人','Client suivant','Siguiente cliente'],
    backEdit:['仕上げに戻る','Back to editing','返回编辑','Retour à l’édition','Volver a editar'],
    koboSaveFirst:['先に［保存する］で写真をタブレットに入れてください','First tap [Save] to keep the photo on this tablet','请先点［保存］把照片存到平板','Touchez d’abord [Enregistrer]','Primero toca [Guardar]'],
    koboOpen:['工房の画面で、いま保存した写真を選んで送ってください','On the studio page, choose the photo you just saved and send it','请在工坊页面选择刚保存的照片并发送','Sur la page de l’atelier, choisissez la photo enregistrée et envoyez-la','En la página del taller, elige la foto guardada y envíala'],
    koboScan:['クリエイト工房の QR を読む','Scan the Create Studio QR code','扫描创作工坊的二维码','Scanner le QR de l’atelier','Escanear el QR del taller'],
    koboGoT:['工房の画面で、いま保存した写真を選んでください','On the studio page, choose the photo you just saved','请在工坊页面选择刚保存的照片','Sur la page de l’atelier, choisissez la photo enregistrée','En la página del taller, elige la foto guardada'],
    koboHead:['開く先：','Opens:','打开：','Ouvre :','Abre:'],
    open:['開く','Open','打开','Ouvrir','Abrir'],
    cancel:['やめる','Cancel','取消','Annuler','Cancelar'],
    qrT:['リストバンドの QR を読む','Scan your wristband QR','扫描手环二维码','Scanner le QR du bracelet','Escanear QR de la pulsera'],
    qrIn:['QR を枠の中に入れてください','Place the QR code inside the frame','请把二维码放进框内','Placez le QR dans le cadre','Coloca el QR dentro del marco'],
    qrBad:['この QR は読めません','This QR code can’t be used','无法读取此二维码','Ce QR n’est pas valide','Este QR no sirve'],
    qrNoCam:['カメラを使えません','The camera is not available','无法使用摄像头','Caméra indisponible','No se puede usar la cámara'],
    qrNum:['。番号で入れてください','. Please enter the number',' 请输入号码','. Saisissez le numéro','. Escribe el número'],
    lang:['言語','Language','语言','Langue','Idioma'],
    finalFail:['できあがりを作れませんでした','Could not create the photo','无法生成成品','Impossible de créer la photo','No se pudo crear la foto']
  };
  var KEY='jf-sam-lang';
  function pick(){
    var q=''; try{ q=new URLSearchParams(location.search).get('lang')||''; }catch(e){}
    if(q && IX[q]!=null) return q;
    try{ var s=sessionStorage.getItem(KEY); if(s && IX[s]!=null) return s; }catch(e){}
    return 'ja';
  }
  var L=pick();
  function t(k,v){ var a=D[k]; var s=a ? (a[IX[L]]||a[0]) : k; if(v) s=s.replace(/\{(\w+)\}/g,function(m,n){ return v[n]!=null?v[n]:m; }); return s; }
  function apply(root){ root=root||document;
    [].forEach.call(root.querySelectorAll('[data-t]'),function(el){ el.textContent=t(el.getAttribute('data-t')); });
    [].forEach.call(root.querySelectorAll('[data-ta]'),function(el){ el.setAttribute('aria-label',t(el.getAttribute('data-ta'))); });
    [].forEach.call(root.querySelectorAll('[data-tp]'),function(el){ el.setAttribute('placeholder',t(el.getAttribute('data-tp'))); });
    document.documentElement.lang=L; document.title=t('title'); }
  var subs=[];
  function set(c){ if(IX[c]==null || c===L) return; L=c; try{ sessionStorage.setItem(KEY,c); }catch(e){} apply(); subs.forEach(function(f){ try{ f(c); }catch(e){} }); }
  try{ sessionStorage.setItem(KEY,L); }catch(e){}
  window.JFT={ t:t, apply:apply, set:set, on:function(f){ subs.push(f); }, lang:function(){ return L; }, LANGS:LANGS, D:D };
})();
