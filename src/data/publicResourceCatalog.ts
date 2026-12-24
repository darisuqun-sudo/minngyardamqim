export const videos = [
 { id:'LPZh9BOjkQs', title:'Large Language Models explained briefly', author:'3Blue1Brown', guide:["كۆرگەندە بىر جۈملىنىڭ كېيىنكى پارچىسىنى پەرەز قىلىدىغان مىسالغا دىققەت قىلىڭ.", "«ئەتە سائەت سەككىزدە» دېگەن يېرىم جۈملە ئۈچۈن ئىككى داۋام يېزىڭ. «دەرس» دېگەن مەزمۇننى قوشۇپ قايتا بېقىڭ.", "جاۋاب: قۇرۇلغان جۈملە راۋان بولسىمۇ، ھەقىقىي دەرس ۋاقتىنى ئىسپاتلىمايدۇ. مەنبەنى ئايرىم تەكشۈرۈڭ."], lesson:2 },
 { id:'JP7ITIXGpHk', title:'CS50P: Functions and Variables', author:'Harvard CS50', guide:["ئالدى بىلەن ئۆزگەرگۈچى، print ۋە فۇنكسىيەنىڭ رولىنى ئايرىڭ.", "Python دا title ناملىق ئۆزگەرگۈچى قۇرۇپ، ئۇنىڭغا خەۋەر ماۋزۇسىنى قويۇڭ. ماۋزۇنى چىقىرىپ، ئاندىن ئۆزگەرتىپ قايتا ئىجرا قىلىڭ.", "جاۋاب: title = \"AI خەۋىرى\" دىن كېيىن print(title) يېڭى قىممەتنى كۆرسىتىدۇ. print نەتىجىنى كۆرسىتىدۇ، ئۆزگەرگۈچى قىممەتنى ساقلايدۇ."], lesson:9 },
 { id:'aircAruvnKk', title:'But what is a neural network?', author:'3Blue1Brown', guide:["رىقەم تونۇش مىسالىدىكى كىرىش، يوشۇرۇن ۋە چىقىش قەۋىتىنى كۆزىتىڭ.", "رەسىم بىر قەۋەتتىن يەنە بىرىگە ئۆتكەندە نېمە كىرىدۇ، نېمە چىقىدۇ؟ ئۈچ قەۋەت سىزىپ بەلگە قويۇڭ.", "سىناق: مودېلغا مەشىقتە كۆرمىگەن رەسىمنى بېرىش نېمىشقا مۇھىم؟ ئەندىزىنى يېڭى مىسالدا ئىشلىتەلىگەنلىكىنى شۇنداق بىلىمىز."], lesson:6 },
];

export const books = [
 { title:'An Introduction to Statistical Learning', author:'James, Witten, Hastie, Tibshirani & Taylor (Python edition)', href:'https://www.statlearning.com/', lesson:17, guide:["Python نى سەل بىلىدىغان، مودېل سىنىقىنى باشلايدىغان ئۆگەنگۈچىگە ماس.", "2-بابتىن باشلاڭ: Statistical Learning. كېيىن Resampling Methods قا ئۆتۈڭ.", "ئوخشاش سانلىق مەلۇماتنى ئۆگىتىش ۋە سىناققا ئىشلەتسەك، نەتىجە نېمىشقا ئىشەنچسىز؟ ئايرىم سىناق توپى بار ۋە يوق ئىككى جەرياننى سىزىڭ."] },
 { title:'Dive into Deep Learning', author:'Aston Zhang et al.', href:'https://d2l.ai/', lesson:18, guide:["Python، تىزىملىك ۋە فۇنكسىيەگە راھەت بولغاندا باشلاڭ.", "Preliminaries، ئاندىن Linear Neural Networks for Regression نى ئوقۇڭ.", "بىر مەشىقتە ئۆگىنىش سۈرئىتىنىلا ئۆزگەرتىڭ. باشقا تەڭشەكلەرنى ئوخشاش قويۇپ، ھەر ئىككى نەتىجىنى خاتىرىلەڭ."] },
 { title:'Deep Learning', author:'Ian Goodfellow, Yoshua Bengio & Aaron Courville', href:'https://www.deeplearningbook.org/', lesson:18, guide:["نېرۋا تورى ۋە مودېل ئۆلچەش ئاساسى بار ئوقۇرمەنگە ماس.", "Machine Learning Basics نى ئوقۇپ، ئاندىن Regularization for Deep Learning نى كۆرۈڭ.", "ئۆگىتىشتىكى خاتالىق تۆۋەنلەپ، سىناقتىكى خاتالىق ئۆرلىسە نېمە كېلىپ چىقىشى مۇمكىن؟ پەرەز، دەلىل ۋە قايتا سىناقنى ئايرىم يېزىڭ."] },
];

// Link reviewed articles to course concepts, without changing the public archive.
export const newsLessons = new Map<string, number>([
  ['news-20261218-huggingface', 26],
  ['news-20261217-google', 23],
]);
