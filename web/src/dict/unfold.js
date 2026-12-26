// Bỏ trợ từ / đuôi chia để đoán các dạng gốc có thể (giữ nguyên từ dict.html bản cũ)
export function simpleUnfold(word){
    var set=[word];
    var noSpace=word.replace(/\s+/g,'');
    if(noSpace!==word)set.push(noSpace);
    var P='에서부터,으로부터,에게서는,한테서는,에게서,한테서,으로서,으로써,에서는,부터는,까지는,에게는,한테는,으로는,께서는,에서,에게,한테,으로,부터,까지,처럼,같이,만큼,밖에,조차,마저,대로,보다,께서,더러,보고,라고,이라는,이야,는,은,가,이,를,을,에,의,와,과,도,만,나,랑,야,들,께,요,이나,든지,라도,나마'.split(',');
    for(var i=0;i<P.length;i++){var p=P[i];if(word.endsWith(p)&&word.length>p.length)set.push(word.slice(0,-p.length));}
    var V='습니다,ㅂ니다,습니까,ㅂ니까,았습니다,었습니다,였습니다,았어요,었어요,였어요,았다,었다,였다,겠습니다,겠어요,겠다,지만,으면서,면서,으며,며,으니까,니까,으므로,므로,느라고,더니,다가,자마자,으려고,려고,으러,러,도록,으면,면,거든,아요,어요,여요,해요,네요,데요,군요,잖아요,지요,죠,더라고요,더군요,는가,은가,ㄴ가,니,냐,나요,네,데,군,지,고,구나,잖아,자,다,아,어,여,해,는,은,ㄴ,을,ㄹ,던,았,었,였,시,셔,실,신,셨,음,ㅁ,기,게,기도,기에는,기에,기를,기가,기로,기까지,기보다,기만,기위해,기위해서,기때문에'.split(',');
    // Run V stripping on all current candidates (including P-stripped)
    var arrV=set.slice();
    for(var si=0;si<arrV.length;si++){var w=arrV[si];for(var i=0;i<V.length;i++){var v=V[i];if(w.endsWith(v)&&w.length>v.length){var stem=w.slice(0,-v.length);set.push(stem+'다');set.push(stem);}}}
    var I={했:'하',해:'하',줘:'주',봐:'보',놔:'놓',둬:'두',됐:'되',켰:'키',갔:'가',왔:'오',줬:'주',샀:'사',섰:'서',컸:'크',났:'나',썼:'쓰',렸:'리',겼:'기',혔:'히',폈:'피',졌:'지',쳤:'치',볐:'비',셨:'시',들었:'듣',물었:'묻',걸었:'걷',들어:'듣',물어:'묻',걸어:'걷',불렀:'부르',몰랐:'모르',흘렀:'흐르',올랐:'오르',빨랐:'빠르',길렀:'기르',불러:'부르',몰라:'모르',더워:'덥',추워:'춥',매워:'맵',쉬워:'쉽',고마워:'고맙',어려워:'어렵',무서워:'무섭',더웠:'덥',추웠:'춥',매웠:'맵',쉬웠:'쉽',고마웠:'고맙',어려웠:'어렵',누웠:'눕',누워:'눕',예뻐:'예쁘',아파:'아프',바빠:'바쁘',랐:'라',놀랐:'놀라',건넜:'건너',일어났:'일어나'};
    var arr=set.slice();
    for(var i=0;i<arr.length;i++){var c=arr[i];for(var k in I){var idx=c.indexOf(k);if(idx!==-1){var prefix=c.substring(0,idx);set.push(prefix+I[k]+'다');set.push(prefix+I[k]);}}}
    return set;
}
