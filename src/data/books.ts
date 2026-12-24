export interface Book {
  title: string;
  author: string;
  genre: string;
  year: number;
  date?: string | null;
  url?: string;
  cover?: string;
}

const data: Book[] = [
  {
    "title": "邓小平时代",
    "author": "（美）傅高义 (Ezra.F.Vogel)",
    "genre": "传记",
    "year": 2013,
    "date": null,
    "url": "https://book.douban.com/subject/20424526/",
    "cover": "/covers/books/deng-xiaoping.webp"
  },
  {
    "title": "钝感力",
    "author": "(日)渡边淳一",
    "genre": "文学",
    "year": 2007,
    "date": "搁浅",
    "url": "https://book.douban.com/subject/2119843/",
    "cover": "/covers/books/dunganli.webp"
  },
  {
    "title": "指数基金投资指南",
    "author": "银行螺丝钉",
    "genre": "理财",
    "year": 2017,
    "date": "2021-09-27",
    "url": "https://book.douban.com/subject/27204860/",
    "cover": "/covers/books/index-fund-guide.webp"
  },
  {
    "title": "万物发明指南：时间旅行者生存手册",
    "author": "(加)瑞安·诺思",
    "genre": "科普",
    "year": 2019,
    "date": "搁浅",
    "url": "https://book.douban.com/subject/34464674/",
    "cover": "/covers/books/how-to-invent-everything.webp"
  },
  {
    "title": "置身事内：中国政府与经济发展",
    "author": "兰小欢",
    "genre": "经济",
    "year": 2021,
    "date": "2022-10-01",
    "url": "https://book.douban.com/subject/35546622/",
    "cover": "/covers/books/embedded.webp"
  },
  {
    "title": "半小时漫画经济学",
    "author": "陈磊 / 半小时漫画团队 / 二混子",
    "genre": "经济学",
    "year": 2019,
    "date": "2022-10-01",
    "url": "https://book.douban.com/subject/34800351/",
    "cover": "/covers/books/half-hour-economics.webp"
  },
  {
    "title": "美国纽约摄影学院摄影教材",
    "author": "美国纽约摄影学院",
    "genre": "摄影",
    "year": 2009,
    "date": "搁浅",
    "cover": "/covers/books/nyip-photography.webp"
  },
  {
    "title": "太白金星有点烦",
    "author": "马伯庸",
    "genre": "小说",
    "year": 2023,
    "date": "搁浅",
    "cover": "/covers/books/taibai-jinxing.webp"
  }
];
export default data;
