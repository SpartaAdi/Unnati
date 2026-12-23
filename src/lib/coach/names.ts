/** Our own lists for hiding names. Add to them freely: one word, small letters, spaces between. */
const list = (words: string) => words.trim().split(/\s+/);

/** First names that are nothing else, so they are hidden in small letters too. */
export const PEOPLE = list(`
aarav aaron aarti aarushi abbas abdul abdullah abhay abhijeet abhijit abhinav abhishek adil aditi aditya adnan afreen aftab agnes ahmad ahmed
aisha aishwarya aisyah ajay ajit akanksha akash akbar akhil akhilesh akshara akshay alex alexander ali alia alice aliya alka allen alok amar ameena amina
amir amit amita amitabh amol amrita amruta amy anamika anant ananya andrea andrew angela anika aniket anil anirudh anish anita anjali anjana anju
ankit ankita ankur ankush anne anshul anthony anu anuj anupam anuradha anurag anushka anwar apoorva aparna archana arif arindam arjun arnav
arpit arpita arun aruna arvind aryan ashish ashley ashok ashutosh ashwin ashwini asif aslam atif atul avinash ayaan ayesha ayush azhar aziz azlan
babita balaji barbara basant bashir benjamin bharti bhaskar bhavana bhavesh bhavna bhavya bhupendra bhushan bilal bindu bipin brian brijesh
catherine chaitanya chandrika charles charlotte charu chetna chirag chitra chloe christina christopher damini daniel danish darren david deborah
debashish deepa deepak deepali deepika deepti denise dennis devansh devendra devika dhananjay dhanush dharmendra dhruv diana dilip dimple dinesh dipak
dipika disha divya dominic donna edward ehsan elizabeth ella emily emma eric esha esther ethan eugene evelyn faisal faizal farah farhan farid farooq
fatima fatimah feroz fiona firoz francis gabriel ganesh gaurav gauri gautam gayatri geeta geetika george girish gopal gopinath govind gurpreet
hafiz hakim hamid hamza hannah hansika hardik harini haris harish harjeet harpreet harsh harsha harshit harshita harvinder hasan hassan heena helen
hemant hemlata henry himanshu hitesh hrithik huda ibrahim ilyas imran inder indrajit irfan isaac ishaan ishita jacob jagdish
jaideep james jamal janaki jasmeet jason jasvinder jatin javed jayant jayanti jayesh jaspreet jeetendra jennifer jeremy jessica jitendra jitesh john
johnny jonathan joseph joshua juhi julia julie justin jyotsna kabir kailash kajal kalpana kalyan kalyani kamla kamlesh kanchan karim karishma karthik
kartik karuna kashish kaushal kaushik kavita kavya kavitha kelvin kenneth keshav ketan ketki kevin khadija khalid kirti kishan kishore komal krishnan krithika
kritika kriti kshitij kunal kusum lakshman lalit lalita latha lavanya laxman laura linda lisa lokesh lucas madhav madhu madhuri madhur mahendra mahesh mahima
malini malik mamta manav mandeep maneesh mangesh manisha manish manju manjeet manjula manjunath manoj mansi manvi maria mariam marina martin
mary matthew mayank meenakshi meera meghna mehul melissa michael michelle milind mitali mithun mohammad mohammed mohan mohit mona monica monika mridul mrinal
mubarak muhammad mukesh mukta murali murugan mustafa nadia nafisa nagesh naina naman namita namrata nancy nandini naresh narendra nasir natasha
nathan naveen navneet nazia neelam neena neeraj neeru neeta neetu neha nicholas nicole nidhi nihal nikhil nikita nilesh nimisha nipun niranjan nirav nirmala
nishant nishtha nita nitesh nithya nitin nitish nivedita noura nurul olivia omar pallavi pamela pankaj paras paresh parth parul parvati
parvez patricia patrick paul pavan pavitra payal philip piyush poonam poornima prabhakar pradeep pradnya praful prajakta prakash pramod pranali
pranav pranay pranjal prasad prasanna prashant prateek pratik pravin praveen preeti preetam preethi prithvi priti priya priyanka puneet punit purnima purvi pushpa
rachel rachit rachna radha radhika raghav raghu rahim rahul raheem rajan rajat rajeev rajendra rajesh rajiv rajkumar raju rajni rakesh ramesh ramya ranbir randeep
ranjan ranjana ranjeet ranjit ranveer rashid rashmi ravi ravindra raymond rebecca reena rehan rekha renu renuka reshma revathi richa richard rinku
rishabh rishi ritesh ritika riya rizal rizwan robert rohan rohit ronak ronald rubina ruchi ruchika rukmini rupal rupesh ryan saad sachin sadia saeed
saif sajid sakshi salim salma salman samantha sameer samir samira samuel sana sandeep sandra sangeeta sanjana sanjay sanjeev sanjiv sanjoy sanket santosh
sapan sarah saransh sarika sarita saroj satish satyam saurabh saurav savita seema shabana shabnam shahid shahrukh shaila shailesh shalini shaan shankar
sharad sharmila sharon shashank shashi shazia sheetal sheila shekhar shikha shilpa shirin shiva shivam shivani shivangi shreyas shreya shruti shubham shubhangi
shweta shyam siddharth siddhartha simran siti smita sneha sohail sohan somesh sonal sonali sonam sonia soniya soumya sourav sreedhar srikanth srinivas sriram stella
stephanie stephen steven subhash subramaniam subramanian sudha sudhanshu sudhir sudheer suhana suhas sujata sujay sukanya suman sumeet sumit sumitra sundeep suneel
sunil sunita supriya surabhi surbhi surekha surendra suresh surinder sushant sushil sushma susan swapnil swara swati syed tabassum tanaya tanisha tanmay tanu
tanvi tanya tariq tarun taruna tejaswini teresa terence timothy tina tracy trisha tushar uday udit ujjwala umesh upasana urmila urvashi usman vaibhav
vaidehi vaishali vaishnavi vandana vanessa vani varsha varun vasant vasudha veena venkat venkatesh vibha vidhi vidya vignesh vijaya vikram vikrant vimla
vincent vineet vineeta vinita vipin vipul virat virendra vishal vishnu vishwanath vivaan wasim wendy william winston xavier xiaoming yamini yasir yasmeen yasmin yogesh yogita
yousef youssef yusof yusuf zaheer zahra zain zainab zaid zakir zara zeenat zoya zubair zulkifli
aadya aarohi aarush aashish abeer adarsh advait advik ahaan akriti alisha amaan amey anaya angad anmol anvi apeksha arnab arohi arshad arshi aryaman asmita avani avantika avni ayansh ayushi azeem bhanu bhargav bhavik bhavin bhuvan
chandresh charan chaya chhavi chinmay chinmayi damodar darpan deepesh deepinder devesh devyani dhairya dheeraj dhiraj dhirendra dhwani dinkar divyansh divyanshu ekansh faraz farzana fauzia firdaus gagan garima gaurangi girija gitanjali gulshan gunjan gurdeep
gurmeet haider hardeep harita harkirat harleen harman hemang himani hridaya iqbal irene ishaani ishan ishani jagjit jayashree jhanvi jigar jignesh jivika junaid kanika kanishk kapil karthika kashvi kaveri khushboo khushbu kiaan
kirat koushik krish krisha kushal laksh lekha lohit madhukar madhumita mahek mahir maitreyi malavika malika manasi manan mandar manik manpreet manvendra mehak mehr mihir mishka mitesh mohsin moksh mrunal mudit mukund murtaza myra nadeem naitik nakul nalini
namit nandita natesh navdeep navya neerav nehal neil nidhish nihar nihira nikunj nimesh nirali nishit nitya nivaan noman ojas omkar oviya palak parikshit parineeti parminder pavithra pinak pradyumna prachi pragya prakriti pranita pratap pratyush preksha prerit
prisha pritam prithviraj priyank priyansh priyanshi radhesh raghunath raghuveer rahil rajveer ramakant ramkumar rangarao ranvir raunak rayaan reeta reyansh ridhi ridhima rishika rishit ritvik rohaan roopa ruhaan rupa rupali rushikesh rutuja saanvi sahana sainath saketh samarth
sameera samyak sanchit sandip sangita sanika sanya sarfaraz sarthak sarvesh sathish satvik satyajit satyendra saumya sayali seerat shabbir shaheen shakeel shalu shambhavi shantanu sharanya shaurya shivaji shivansh shivraj shlok shobhit shreyansh shridhar shrikant shrishti shrutika shubha
shubhankar simarpreet sitaram smital snehal sohini soham sourabh sreeja sreenivas srinidhi srishti subodh suchitra sudarshan sudhakar sugandha sujit sulekha sumana sumedh sunaina supriyo sushmita sutapa swarnali swetha syeda tamanna tanish tanvir tanveer tapas tasneem tejasvi trupti tushaar
udbhav ujjwal urvi utkarsh vaani vasundhara vatsal vedant veer veeresh venugopal vijayalakshmi vijeta vimala vinaya viraj viren vishakha vismaya vrinda vyom waseem yashaswi yashika yashoda yashwant yuvika yuvraj zeeshan zubin zuber
aaliyah abigail adam alan albert alfred amanda andre angus audrey beatrice bernard beth bradley brandon brenda bridget bruce bryan calvin cameron carl carla carlos carmen caroline cheryl chris cindy claire clara clement colin connor craig cynthia
derek desmond dominique doris dorothy douglas dylan edwin eileen elena eleanor eliza ellen elliot erica erin ernest esme evan fernando florence freddie gareth gavin geoffrey gerald gloria gordon graham greg gregory hazel hector holly howard hugo isabel isabella
jacqueline jake jamie janet janice jared jasper jeffrey jenny jerome joan joanna joel jordan jose judith judy karen kate katherine kathleen katie keith kelly kimberly kirsten kristen kyle larry lauren lawrence leon leonard liam lillian logan lorraine louis louise luca lucy luke lydia
marcus margaret marianne marilyn mario marissa marvin mateo megan melanie mia miguel miriam morgan natalie nathaniel noah nora norman oliver oscar pablo paige paula penelope peter phoebe rafael ralph ricardo ronnie rosie russell ruth sabrina sally sean sebastian serena shane
shaun shirley simon sophia sophie stanley stefan stuart suzanne sylvia theo theresa tiffany tony travis trevor valerie vera veronica victoria walter wayne yvonne zachary
abdulla abdulrahman aminah azman faridah fazil ghanim hadi hafsa haikal hakeem halimah hamad haniff haslinda hassanal hidayah hisham idris ismael jamilah jassim khairul khalifa latifa layla maha maryam masood mohamed munira nabil nadiah najib nasser nurhaliza rania rashida razak rosli rosnah ruslan salem sharifah shafiq suhaila sultan syafiq waleed yasser zaki zulaikha
cheng jiawei jing jinhao junhao kaixin liang meihua peishan ruixin shufen siew weijun wenjie xinhui xiuling yanting yihan yongsheng zihao zixuan
weiming weijie jiahui huimin meiling meilin xinyi yiling yuting zhiwei junwei kaiwen
विक्रम अमित राहुल नेहा प्रिया अंकित अंजलि अनिल अनीता अनुराग अभिषेक अमन अर्जुन अरुण अर्पिता अरविंद अशोक आदित्य आयशा आरव इमरान कबीर कविता कार्तिक
कुणाल गणेश गौरव गीता चिराग जतिन जितेंद्र तन्वी तुषार दिनेश दिलीप दीपक दीपिका देवेंद्र धीरज नरेश नवीन निखिल निशांत निधि नितिन नीरज नीलम नीतू
पंकज पल्लवी पूजा पूनम प्रकाश प्रदीप प्रवीण प्रशांत फरहान फातिमा भावना मनीष मनीषा मनोज महेश मीना मीनाक्षी मीरा मुकेश मोहन मोहित रमेश रवि
राकेश राजीव राजू राजेश राधिका रितिका रितेश रीना रेखा रोहन रोहित ललित वरुण वंदना विनय विनोद विवेक विशाल वैभव शालिनी शिखा शिल्पा शिवम शुभम
श्रुति श्रेया श्वेता अक्षय अजय अनन्या अनुज अपर्णा अमृता अर्चना अलका आकांक्षा आरती ईशा उमेश ऋषि कमलेश करिश्मा काजल किशोर कृष्णा केतन कोमल गिरीश गोपाल चंदन चेतन जयेश जावेद तरुण दीप्ति देव नंदिनी नमन नमिता नासिर नितेश पायल पारस पीयूष प्रियंका प्रीति फैसल
बबीता भरत भास्कर मंजू मधु ममता मयंक माधव मानसी मोनिका यश योगेश रंजन रजत रश्मि राजन राजेंद्र रुचि रूपा रोहिणी लक्ष्मण लता विपिन विनीत वीणा शबनम शशि शाहिद शैलेश संगीता संजय संजीव संतोष संदीप सचिन समीर सरिता साक्षी सीमा सुनील सुनीता सुमित सुरेश सलमान सविता साहिल सिद्धार्थ सिमरन सुजाता सुधीर सुधा सुमन सुषमा सोनम सोनिया सोनू हरि हेमंत ज़ोया ज़ैनब सौरभ स्नेहा स्वाति हरीश हर्ष हिमांशु
`);

/** Family names, hidden in small letters too. */
export const FAMILIES = list(`
sharma verma gupta kulkarni iyer iyengar nair menon pillai reddy naidu patil joshi deshpande deshmukh singh kaur khan pathan sheikh shaikh qureshi ansari siddiqui mehta shah patel agarwal aggarwal agrawal mishra pandey tiwari tripathi
dubey dwivedi trivedi chaturvedi shukla yadav chauhan chaudhary choudhary chowdhury chopra kapoor kapur malhotra bose banerjee mukherjee chatterjee bhattacharya dutta ghosh sengupta dasgupta shetty hegde gowda desai parikh bhatt bhat saxena
srivastava shrivastava sinha goel goyal garg bansal mittal singhal arora khanna sethi bhatia ahuja kohli gill sandhu dhillon sidhu grewal thakur rathore rathod rajput solanki parmar fernandes fernandez dsouza pinto pereira varghese kurian
bhosale jadhav pawar shinde kale gokhale apte chavan kadam sawant naik kamath prabhu acharya murthy krishnamurthy venkataraman subbarao raghavan rangarajan balakrishnan radhakrishnan natarajan ramanathan
bajaj bhalla chadha chawla dhawan grover juneja kalra kakkar khurana luthra madan mahajan makhija narang oberoi puri sabharwal sachdeva suri talwar vohra wadhwa bedi anand
lim wong chan goh ong teo koh chua yeo tay ismail osman rahman hussain hashim alhashimi almansoori alfarsi
smith johnson williams jones davis miller wilson taylor thomas thompson anderson jackson harris clark lewis robinson walker wright scott evans turner parker collins edwards stewart morris murphy cooper
शर्मा वर्मा गुप्ता सिंह कौर खान मेहता शाह पटेल अग्रवाल मिश्रा पांडे तिवारी यादव चौहान चौधरी चोपड़ा कपूर मल्होत्रा रेड्डी नायर जोशी पाटिल देसाई कुलकर्णी अय्यर
`);

/** First names that are sometimes everyday words. Hidden with a capital anywhere, or with "ne", "ji", "said". */
export const ALSO_WORDS = list(`
aakash aasha aashna aman anna ambar amrit anand bharat bhakti bill bob bobby bunty chanda chandan chandni chandra chetan crystal daisy darshan deep dev devi dhara diya drew
durga ekta eva eve frank gene gopi grace guru guy hans harmony hari heather hina indira indu ira iris ivy jack jai jasmine jay jaya jeet jeevan jivan jo josh jyoti kali kamal kiran
kirpa kripa krishna kumar lakshmi lata laxmi leela lily mani mannat maya meena megha melody miles mina mira mohini moti muskan neel neeti nisha niyati noor olive om pearl penny pinky pooja prerna
pratibha raj raja ram rama ray ritu rob rohini roshan roshni ruby sachi sagar sahil sandhya sangam saras savera shakti sher shiv shobha shraddha shri siddhi sitara smriti sonu sue sundar suraj surya
swapna sweety tara tej tejas tripti uma umang usha uttam vijay vikas vimal vinay vinod violet vivek wade yash zeal rose bella
आकाश आनंद ज्योति विकास विजय किरण राज राजा रानी करण सागर संध्या स्मृति
`);

/** The same, but far more often a word than a name. At the start of a sentence they stay. */
export const RATHER_WORDS = list(`
angel art asha autumn baby barkha bela bina charity chase chand christian dawn daya don earl faith grant gyan happy honey hope joy karan khushi king lal lucky major mark max may melody neeti pat patience pawan prem
pragati rani rich rusty samar sandy sapna sara shanti simple sona summer sunny unnati vishwas will jaan dua sukh man
आशा खुशी शांति प्रेम सपना रोशनी
`);

/** Capital letters that are not names of people or firms. The coach needs them. */
export const STAY = new Set(
  list(`
i im ive ill id
monday tuesday wednesday thursday friday saturday sunday mondays tuesdays wednesdays thursdays fridays saturdays sundays mon tue tues wed thu thur thurs fri sat sun
january february march april may june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec
somwar somvar mangalwar mangalvar budhwar budhvar guruwar guruvar shukrawar shukravar shaniwar shanivar raviwar ravivar itwar
diwali deepavali holi eid ramadan ramzan christmas navratri navaratri dussehra dasara durga puja pongal onam rakhi rakshabandhan bandhan ganpati chaturthi janmashtami lohri baisakhi
karwa chauth chhath easter new year eve republic independence raya cny lunar sankranti makar ugadi gudi padwa bhai dooj dhanteras shivratri mahashivratri gurpurab muharram thaipusam national valentine valentines
india indian indians hindustan desi singapore singaporean singaporeans uae emirates emirati emiratis dubai sharjah ajman abu dhabi usa us uk eu america american americans europe european asia asian apac sea mena gcc gulf middle east west north south
malaysia malaysian indonesia indonesian thailand thai vietnam vietnamese philippines filipino japan japanese china chinese korea korean hong kong taiwan australia australian zealand sri lanka lankan nepal nepali
bangladesh bangladeshi pakistan pakistani bhutan myanmar cambodia saudi arabia arab arabs qatar oman kuwait bahrain egypt israel turkey africa african kenya nigeria germany german france french italy italian spain spanish
netherlands dutch switzerland swiss sweden norway denmark finland poland russia russian ireland irish scotland england british britain canada canadian mexico brazil western eastern northern southern
delhi mumbai bombay bangalore bengaluru chennai madras kolkata calcutta hyderabad secunderabad pune ahmedabad surat jaipur lucknow kanpur nagpur indore bhopal patna vadodara baroda ghaziabad noida gurgaon gurugram faridabad ncr
chandigarh mohali ludhiana amritsar jalandhar shimla manali dehradun rishikesh haridwar agra varanasi banaras allahabad prayagraj ranchi raipur bhubaneswar guwahati kochi cochin trivandrum coimbatore madurai mysore mysuru mangalore
vizag visakhapatnam vijayawada nashik aurangabad goa kerala punjab haryana gujarat maharashtra rajasthan bihar bengal karnataka telangana andhra pradesh tamil nadu uttar odisha assam kashmir ladakh jammu himachal uttarakhand jharkhand
kuala lumpur kl penang johor bahru jakarta bali bangkok phuket hanoi ho chi minh manila cebu tokyo osaka seoul busan beijing shanghai shenzhen taipei sydney melbourne perth brisbane auckland colombo kathmandu dhaka karachi lahore
riyadh jeddah doha muscat cairo istanbul nairobi lagos johannesburg london manchester paris berlin munich frankfurt amsterdam zurich geneva rome milan madrid barcelona dublin new york nyc san francisco los angeles chicago boston seattle toronto vancouver
city town village airport station mall metro road street lane park beach hotel temple mandir church mosque masjid gurudwara
english hindi hinglish tamil telugu kannada malayalam marathi gujarati punjabi bengali urdu odia mandarin malay arabic sanskrit
hindu muslim christians sikh jain buddhist god bhagwan allah ishwar gita quran bible yoga
boss manager director president founder owner partner lead leader head chief officer executive associate analyst consultant engineer architect developer designer accountant lawyer doctor nurse teacher trainer coach mentor intern
client clients customer customers vendor vendors supplier prospect prospects buyer team teams colleague colleagues senior junior peer staff recruiter driver maid cook guard neighbour neighbor
wife husband mother father mom mum mummy mumma mama maa ma amma dad daddy papa pappa appa baba son daughter beta beti bete kid kids baby brother sister bhai bhaiya didi behen uncle aunty aunt auntie chacha chachi mama mami mausi bua fufa
aai ammi abbu abba akka tai kaka kaki masi maasi thatha paati ajji ajja baba dada dadi nana nani grandfather grandmother grandma grandpa jiju bhabhi saas sasur cousin nephew niece family friend friends yaar bro sir madam maam mam mr mrs ms miss dr prof shri smt saab sahab ji
hr crm ceo cto cfo coo cmo cro cxo vp svp avp gm md bd bdm ae sdr am rm pm tl it qa ui ux ai ml iot ot scada plc mes erp sap api sdk saas paas poc rfp rfq rfi sow nda msa po pr sla kpi kpis okr okrs roi arr mrr tcv acv qbr mbr emi gst tds pan kyc ctc pf fy
hq wfh wfo ooo eod eow eom asap fyi btw tbh omg lol ok okay tv ac am pm ist sgt gst utc id pdf ppt xls url otp sms vpn usb gps atm upi led lcd suv bpm b2b b2c d2c p1 p2 v1 v2 q1 q2 q3 q4 h1 h2 pip pto faq ngo mba btech phd iit iim nri mrt hdb usd inr aed sgd rs
whatsapp slack teams zoom excel gmail linkedin word powerpoint outlook meet calendar notion youtube instagram insta facebook twitter netflix uber ola swiggy zomato iphone ipad mac macbook android windows wifi wi fi bluetooth unnati
sales marketing finance legal operations ops support product engineering design delivery procurement admin department dept office company business industry market markets account accounts region territory board group unit
meeting meetings call calls review reviews demo demos deal deals pipeline forecast quarter quarterly monthly weekly daily annual yearly target targets quota budget proposal contract order orders invoice project projects plan report reports deck presentation workshop
training interview feedback appraisal promotion townhall standup sync email emails mail mails message messages chat lunch dinner breakfast tea coffee chai gym workout run walk swim cricket football badminton movie party wedding birthday anniversary trip holiday leave
kickoff offsite onsite reporting regional global local corporate strategy planning performance culture values hall hands floor lobby cafeteria conference summit webinar event expo
phase stage step day week month year morning afternoon evening night today tomorrow yesterday kal aaj parso subah shaam raat dopahar
the a an and or but so if then when while because as at by for from in into of off on onto out over to up with without about after before again also always never not no yes nah just very too only even still yet once
my me mine myself we us our ours you your yours he him his she her hers they them their theirs it its this that these those here there where who whom whose which what why how
is am are was were be been being do does did done have has had can could would shall should may might must let lets dont didnt cant wont isnt wasnt
main mai maine mujhe mera meri mere hum humne humein hamara hamari tum tumne tumhe tera teri tere tu tune aap aapne apna apni apne woh wo voh usne use uska uski uske unhone unka unki unke unko usko isne iska iski iske isko yeh ye inhone
kya kyun kyu kaise kab kahan kaun kisi kisne kisko koi kuch sab sabne sabko sabhi hai hain tha thi the ho hoga hogi hua hui hue raha rahi rahe gaya gayi gaye kiya kari kar karna karta karti karte ka ki ke ko se mein me par pe tak ne aur ya lekin magar toh to bhi hi na nahi nahin haan phir fir ab abhi bas bahut bohot
`),
);

/** Everyday words that the other lists miss. Mostly nouns that come before "ne". */
export const EVERYDAY = list(`
log logon logo dost doston saathi padosi bachche bacche bachcho ladka ladke ladki aadmi aurat insaan dono teeno charo mann man dil dimag dimaag khud jisne kisine sabhi dusre doosre dusron pehle wale waale wali log janab chachu mami
colleague clients bossji receptionist cashier waiter shopkeeper dukandar mechanic plumber electrician landlord tenant watchman security chowkidar conductor passenger rider biker auto autowala cabbie teammate roommate classmate batchmate
abhi ama ami ana aana bina jana jaana jane jaane janna hona hone hana lana laana lena lene lene dena dene mila mile mili milna sara saara sari saari dina din dino diya diye kiya kiye naya naye nayi roz rozana una rata raha rahi rahi rahe para pari
kara kare karo mara mare mari maro bana bane bani banna gira gire giri leta lete leti deta dete deti khana khaana peena sona sone sota uthna baitha baithe gana gaana rona rone hasna hans hansi nana nani mana maana mane mani tana taana
bura bure buri acha accha achha achhi achhe theek thik sahi galat thoda thodi thode zyada jyada kam bada bade badi chota chhota choti chhoti shant shaant gussa pareshan khush dukhi udaas thaka thak thakan neend sapna
rasta raaste ghar gharwale kaam paisa paise samay waqt baat baatein baaton jawab sawaal sawal matlab wajah cheez cheezein jagah taraf saath andar bahar upar neeche aage peeche paas door saamne samne beech
suna sunna suno bola bole boli bolna bolte kaha kahi kahe kehna dekha dekhe dekhi dekhna socha soch sochna laga lagi lage lagna chala chale chali chalo aaya aaye aayi aao gussa ruka ruki roka bheja bheji likha likhi padha padhi
felt slept woke skipped forgot forgave froze vented snapped sulked overthought overthinking procrastinated dictated journaled meditated jogged stretched hiked gymmed
anyway anyways honestly luckily sadly thankfully hopefully eventually somehow whatever nothing something everything someone anyone everyone nobody everybody anybody somebody
hello hi hey thanks thank sorry please wow oof ugh hmm arre arrey yaar uff chalo achanak shayad zaroor bilkul waise vaise matlab isliye kyunki agar jab tab jaise jab warna varna
मैं मैंने मुझे मेरा मेरी मेरे हम हमने आप आपने उसने उन्होंने बॉस क्लाइंट मैनेजर टीम पत्नी पति माँ मां मम्मी पापा पिताजी माताजी भाई बहन भैया दीदी बेटे बेटी बेटा दोस्त दोस्तों लोगों लोग सब सबने सभी किसी दोनों खुद मन दिल दिमाग
सर मैडम मालिक ड्राइवर पड़ोसी डॉक्टर टीचर कस्टमर चाचा चाची मामा मामी मौसी बुआ दादा दादी नाना नानी सास ससुर बच्चे बच्चों लड़के लड़की आदमी औरत कंपनी ऑफिस साहब साथी सहकर्मी गार्ड पहले एक जिस किस इस उस इन उन अपने
`);

/** Words that often open a sentence just before a firm's name, and are not part of it. */
export const OPENERS = new Set(
  list(`met told lost won closed sent got gave saw heard told took made kept left went came said quit big small good bad great poor old new next last first both all each every another such same more most many few some any
  even though although since until unless during between against despite like unlike per via plus minus than hence thus maybe perhaps guess hope think feel felt know knew want need love hate dear hi hey hello thanks thank
  finally luckily sadly honestly suddenly then now later soon earlier still again update congrats sorry please`),
);
