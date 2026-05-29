import { useEffect } from 'react'

import { useRef, useState } from 'react'
import GameState from './engine'
import Piece from './pieces/piece'
import { readEmbedViewportSize } from './embedViewport'

type GameProps = {
        lobbyId: string;
        socket: WebSocket | null;
        embed?: boolean;
    }

const Game: React.FC<GameProps> = ({ lobbyId, socket, embed = false }) => {
    
    const canvasRef = useRef<null | HTMLCanvasElement>(null)
    const shellRef = useRef<null | HTMLDivElement>(null)
    const pieceRef = useRef<null | Piece>(null)
    const selectedPosRef = useRef<null | [number, number]>(null)
    const [game, setGame] = useState<null | GameState>(null)


    useEffect(() => {
        if (canvasRef.current === null) return
        const canvas = canvasRef.current
        const ctx = canvas.getContext("2d")
        if (!ctx) {
            alert("Error: Could not initialize HTML canvas")
            return
        }
        const engine = new GameState(canvas, ctx, { embed })
        setGame(engine)

    }, [embed])

    useEffect(() => {
        if (!embed || !game) return

        const syncSize = () => {
            game.resize(readEmbedViewportSize(), true)
        }

        syncSize()
        const observer = new ResizeObserver(syncSize)
        observer.observe(document.documentElement)

        // MCEF browser.resize() from Java does not fire window "resize"
        const interval = window.setInterval(syncSize, 250)

        return () => {
            observer.disconnect()
            window.clearInterval(interval)
        }
    }, [embed, game])
    
    const files = ('abcdefgh').split('')

    // matrix coordinates use { column, row } so they can be converted to readable chess notation.
    const matrixPosToChessNote = (column:number, row:number) => {
        return files[column] + (8 - row)
    }
    useEffect(() => {
        if (!socket || !game) return

        socket.onmessage = (event) => {
            console.log('server message', event.data, 'for lobby', lobbyId)
        }
    }, [socket, game, lobbyId])

    useEffect(() => {
        if (!game || !canvasRef.current) return      
        
        const pxToMatrixPos = (px:number, py:number, game: GameState)=>{
            
            const boardRows = game.board.board.length;
            const boardCols = game.board.board[0]?.length ?? 0;

            const canvas_x = px * (canvasRef.current?.width ?? 1) / (canvasRef.current?.clientWidth ?? 1)
            const canvas_y = py * (canvasRef.current?.height ?? 1) / (canvasRef.current?.clientHeight ?? 1)

            const square_width = (canvasRef.current?.width ?? 1) / boardCols;
            const square_height = (canvasRef.current?.height ?? 1) / boardRows;

            let column = Math.floor(canvas_x / square_width);
            let row = Math.floor(canvas_y / square_height);
            
            column = Math.max(0, Math.min(boardCols - 1, column));
            row = Math.max(0, Math.min(boardRows - 1, row));

            return [column, row] as const
        }
        const canvasEl = canvasRef.current!

        const sendMove = (moveData: any) => {
            socket?.send(JSON.stringify({ lobby_id: lobbyId, type: "piece_move", data: moveData }));
        };

        const localPos = (clientX: number, clientY: number) => {
            const rect = canvasEl.getBoundingClientRect()
            return [clientX - rect.left, clientY - rect.top] as const
        }

        const handleUp = (clientX: number, clientY: number) => {
            console.log(game.board.board)
            let [column, row] = pxToMatrixPos(...localPos(clientX, clientY), game)
            
            console.log(matrixPosToChessNote(column, row))
            pieceRef.current?.setDestPosition(column, row, game.board.squareSize)

           
            
            if(selectedPosRef.current){
                const [fromColumn, fromRow] = selectedPosRef.current
                
                if (fromColumn != column || fromRow != row){ //piece changes pos
                    const destSquare = game.board.board[row][column]
                    
                    if(pieceRef.current && !pieceRef.current?.hasMoved){
                        pieceRef.current.hasMoved = true;
                    }
                    if(pieceRef.current){
                        if( destSquare?.color !== pieceRef.current.color){ 
                            console.log("move", matrixPosToChessNote(fromColumn, fromRow), "to", matrixPosToChessNote(column, row))
                            console.log(destSquare?.color, pieceRef.current.color)
                            
                        } else {console.log("invalid move: cannot capture own piece")}
                        game.board.movePiece(fromColumn, fromRow, column, row);
                        sendMove({
                              from_x: fromColumn, from_y: fromRow , to_x: column, to_y: row 
                        }
                        )
                    }
                }
            }
            if(pieceRef.current) {
                //console.log(pieceRef.current)
            }
            pieceRef.current = null
            selectedPosRef.current = null
            
            game.update()
        }
        const handleMove = (clientX: number, clientY: number) => {
            const [mouseX, mouseY] = localPos(clientX, clientY)

            pieceRef.current?.setMousePosition(mouseX, mouseY);
            game.update();
        }
        const handleDown = (clientX: number, clientY: number) => {
            const [column, row] = pxToMatrixPos(...localPos(clientX, clientY), game)
            
            pieceRef.current = game.board.board[row][column]
            selectedPosRef.current = [column, row]
            
            if (pieceRef.current) {

                const moves = pieceRef.current.getPossibleMoves(game.board.board)

                let moveNotes:string[] = []
                
                for (const move of moves){
                    moveNotes.push(matrixPosToChessNote(move.i, move.j))

                }
                console.log( moveNotes )
            }
        }

        let dragging = false

        const onPointerDown = (e: PointerEvent) => {
            e.preventDefault()
            dragging = true
            handleDown(e.clientX, e.clientY)
        }
        const onPointerMove = (e: PointerEvent) => {
            if (!dragging) return
            e.preventDefault()
            handleMove(e.clientX, e.clientY)
        }
        const onPointerUp = (e: PointerEvent) => {
            if (!dragging) return
            e.preventDefault()
            dragging = false
            handleUp(e.clientX, e.clientY)
        }

        const onMouseDown = (e: MouseEvent) => {
            e.preventDefault()
            dragging = true
            handleDown(e.clientX, e.clientY)
        }
        const onMouseMove = (e: MouseEvent) => {
            if (!dragging) return
            handleMove(e.clientX, e.clientY)
        }
        const onMouseUp = (e: MouseEvent) => {
            if (!dragging) return
            dragging = false
            handleUp(e.clientX, e.clientY)
        }

        if (embed) {
            // MCEF injects legacy mouse events, not pointer events
            canvasEl.addEventListener("mousedown", onMouseDown)
            window.addEventListener("mousemove", onMouseMove)
            window.addEventListener("mouseup", onMouseUp)
        } else {
            canvasEl.addEventListener("pointerdown", onPointerDown)
            canvasEl.addEventListener("pointermove", onPointerMove)
            canvasEl.addEventListener("pointerup", onPointerUp)
            canvasEl.addEventListener("pointercancel", onPointerUp)
        }

        return (() => {
            if (embed) {
                canvasEl.removeEventListener("mousedown", onMouseDown)
                window.removeEventListener("mousemove", onMouseMove)
                window.removeEventListener("mouseup", onMouseUp)
            } else {
                canvasEl.removeEventListener("pointerdown", onPointerDown)
                canvasEl.removeEventListener("pointermove", onPointerMove)
                canvasEl.removeEventListener("pointerup", onPointerUp)
                canvasEl.removeEventListener("pointercancel", onPointerUp)
            }
        })


    }, [game, socket, lobbyId, embed])




    return (
        <div ref={shellRef} className={embed ? 'game-shell' : undefined}>

            <canvas ref={canvasRef} style={embed ? undefined : { background: "white" }} />

        </div>
    )
}

export default Game