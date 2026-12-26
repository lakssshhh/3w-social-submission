import {feedPage} from './pagination.js'
import express from 'express'
import cors from 'cors'
import {rateLimit} from 'express-rate-limit'
import jwt from 'jsonwebtoken'
import sharp from 'sharp'
import {MongoClient,ObjectId} from 'mongodb'
import {hash,matches,check,clean,postText,points} from './helpers.js'

const {MONGODB_URI,JWT_SECRET,CLIENT_URL='http://localhost:5173',PORT=4000}=process.env
if(!MONGODB_URI || !(JWT_SECRET?.length>=32)) throw Error('Configure MONGODB_URI and JWT_SECRET')
const db=(await new MongoClient(MONGODB_URI).connect()).db()
const users=db.collection('users'), posts=db.collection('posts')
await users.createIndex({email:1},{unique:true})
await users.createIndex({name:1},{unique:true})
await posts.createIndex({likeCount:-1,_id:-1})
await posts.createIndex({commentCount:-1,_id:-1})
await posts.createIndex({author:1,created:-1})
await posts.createIndex({'likes.name':1,'likes.at':-1})
await posts.createIndex({author:1,_id:-1})
await posts.createIndex({'likes.name':1,_id:-1})
const app=express()
if(process.env.RENDER==='true') app.set('trust proxy',1)
app.use(cors({origin:CLIENT_URL}))
app.use(express.json({limit:'3mb'}))
app.get('/health',(_,res)=>res.json({ok:true}))
app.use('/auth',rateLimit({windowMs:60000,limit:30,message:{error:'Try again in a minute'}}))
app.post(['/auth/signup','/auth/login'],async(req,res)=>{
  const email=clean(req.body?.email,254).toLowerCase()
  const password=req.body?.password
  check(/^\S+@\S+\.\S+$/.test(email),'Enter a valid email')
  check(typeof password==='string' && password.length>=8 && password.length<=128,'Use 8–128 characters')
  if(req.path.endsWith('signup')){
    const name=clean(req.body.name,24).toLowerCase()
    check(/^[a-z0-9_]{3,24}$/.test(name),'Use 3–24 letters, numbers or underscores')
    await users.insertOne({name,email,password:await hash(password)})
    return res.status(201).json({ok:true})
  }
  const user=await users.findOne({email})
  check(user && await matches(password,user.password),'Incorrect email or password',401)
  res.json({name:user.name,token:jwt.sign({name:user.name},JWT_SECRET,{expiresIn:'1d'})})
})
function auth(req,res,next){
  try{req.name=jwt.verify(req.get('authorization')?.split(' ')[1],JWT_SECRET).name}
  catch{return res.status(401).json({error:'Please sign in again'})}
  next()
}
function id(value){
  check(typeof value==='string' && ObjectId.isValid(value),'Invalid ID')
  return new ObjectId(value)
}
// Images are fetched separately so scrolling never downloads a page of base64 data.
const projection={image:0}
app.get('/posts',async(req,res)=>{
  const query={}
  const q=clean(req.query.q,80)
  if(q){
    const regex=new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i')
    query.$or=[{author:regex},{text:regex}]
  }
  if(req.query.author) query.author=clean(req.query.author,24)
  if(req.query.liked) query['likes.name']=clean(req.query.liked,24)
  const page = feedPage(req.query, id)
  const rows = await posts.find({...query, ...page.filter}, {projection})
    .sort(page.order).limit(page.limit).toArray()
  res.json(page.result(rows))
})
app.get('/images/:id',async(req,res)=>{
  const p=await posts.findOne({_id:id(req.params.id)},{projection:{image:1}})
  check(p?.image,'Image unavailable',404)
  res.type('webp').set('Cache-Control','public, max-age=86400').send(Buffer.from(p.image.buffer))
})
app.post('/posts',auth,async(req,res)=>{
  const raw=req.body?.image
  const text=postText(req.body?.text,raw)
  let image
  if(raw){
    check(typeof raw==='string' && /^data:image\/(png|jpeg|webp);base64,/.test(raw),'Choose a PNG, JPEG or WebP')
    try{
      const source=sharp(Buffer.from(raw.split(',')[1],'base64'),{limitInputPixels:25000000})
      if(!['jpeg','png','webp'].includes((await source.metadata()).format)) throw Error()
      image=await source.rotate().resize(1440,1440,{fit:'inside',withoutEnlargement:true}).webp().toBuffer()
    }catch{check(false,'Invalid or oversized image')}
  }
  const post={author:req.name,text,hasImage:!!image,created:new Date(),likes:[],comments:[],likeCount:0,commentCount:0}
  const {insertedId}=await posts.insertOne({...post,image})
  res.status(201).json({...post,_id:insertedId})
})
app.put('/posts/:id/like',auth,async(req,res)=>{
  const liked=req.body?.liked
  check(typeof liked==='boolean','Invalid like')
  const name=req.name
  // Conditional writes keep the counter correct when a client retries.
  const _id=id(req.params.id)
  await posts.updateOne({_id,'likes.name':liked?{$ne:name}:name},liked?
    {$push:{likes:{name,at:new Date()}},$inc:{likeCount:1}}:
    {$pull:{likes:{name}},$inc:{likeCount:-1}})
  const post=await posts.findOne({_id},{projection})
  check(post,'Post unavailable',404)
  res.json(post)
})
app.post('/posts/:id/comments',auth,async(req,res)=>{
  const text=clean(req.body?.text,500)
  check(text,'Enter a comment')
  const post=await posts.findOneAndUpdate({_id:id(req.params.id)},
    {$push:{comments:{name:req.name,text,at:new Date()}},$inc:{commentCount:1}},
    {returnDocument:'after',projection})
  check(post,'Post unavailable',404)
  res.json(post)
})
app.get('/rewards',auth,async(req,res)=>{
  const day=86400000,offset=19800000
  const at={$gte:new Date(Math.floor((Date.now()+offset)/day)*day-offset)}
  const name=req.name
  const published=!!await posts.findOne({author:name,created:at},{projection:{_id:1}})
  const count=await posts.countDocuments({author:{$ne:name},likes:{$elemMatch:{name,at}},comments:{$elemMatch:{name,at}}},{limit:15})
  res.json({published,count,points:points(published,count)})
})
app.use((err,req,res,next)=>{
  if(err.code===11000) return res.status(409).json({error:'Email or username already taken'})
  const status=err.status||500
  res.status(status).json({error:status===500?'Server error':status===413?'Image too large':err.type?'Invalid request':err.message})
})
app.listen(PORT,()=>console.log('Listening on',PORT))
