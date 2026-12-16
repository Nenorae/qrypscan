
// frontend/components/ContractInteractor.js
import { useState, useEffect } from 'react';
import { ethers } from 'ethers';

const BESU_RPC_URL = process.env.NEXT_PUBLIC_BESU_RPC_URL || 'https://besu.nenorae.my.id';

// Helper untuk mendapatkan provider dan signer
async function getEthers() {
    if (typeof window === 'undefined' || typeof window.ethereum === 'undefined') {
        throw new Error("Dompet Web3 (seperti MetaMask) belum terpasang di browser.");
    }
    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    return { provider, signer };
}

// Komponen untuk satu fungsi
function Function({ func, contract, contractAddress }) {
    const [inputs, setInputs] = useState({});
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);
    const [isLoading, setIsLoading] = useState(false);

    const handleInputChange = (paramName, value) => {
        setInputs(prev => ({ ...prev, [paramName]: value }));
    };

    const executeFunction = async () => {
        setIsLoading(true);
        setResult(null);
        setError(null);

        try {
            const args = func.inputs.map(input => inputs[input.name] || '');
            let res;
            if (func.stateMutability === 'view' || func.stateMutability === 'pure') {
                res = await contract[func.name](...args);
                if (typeof res !== 'string') {
                    setResult(
                        JSON.stringify(
                            res,
                            (_, value) => (typeof value === 'bigint' ? value.toString() : value),
                            2
                        )
                    );
                } else {
                    setResult(res);
                }
            } else {
                // Ini adalah fungsi write
                const ethersData = await getEthers();
                const targetAddress = contract.target || contractAddress;
                const connectedContract = new ethers.Contract(targetAddress, contract.interface.fragments, ethersData.signer);

                const txOptions = {};
                if (func.payable) {
                    const payableValue = inputs['payableValue'];
                    if (!payableValue) throw new Error("Value is required for payable function");
                    txOptions.value = ethers.parseEther(payableValue);
                }

                const tx = await connectedContract[func.name](...args, txOptions);
                setResult(`Transaction sent! Hash: ${tx.hash}`);
                await tx.wait();
                setResult(`Transaction confirmed! Hash: ${tx.hash}`);
            }
        } catch (e) {
            setError(e.reason || e.shortMessage || e.message || "An error occurred.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="p-4 border rounded-md bg-gray-50 dark:bg-gray-800 dark:border-gray-700 mb-4">
            <h4 className="font-bold text-lg mb-2 text-gray-800 dark:text-gray-100">{func.name}</h4>
            <div className="space-y-3">
                {func.inputs.map((input, index) => (
                    <div key={index}>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{input.name} ({input.type})</label>
                        <input
                            type="text"
                            onChange={(e) => handleInputChange(input.name, e.target.value)}
                            placeholder={`${input.name} (${input.type})`}
                            className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm dark:bg-gray-900 dark:border-gray-600 dark:text-gray-100"
                        />
                    </div>
                ))}
                {func.payable && (
                     <div >
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Value (ETH)</label>
                        <input
                            type="text"
                            onChange={(e) => handleInputChange('payableValue', e.target.value)}
                            placeholder="Value (ETH)"
                            className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm dark:bg-gray-900 dark:border-gray-600 dark:text-gray-100"
                        />
                    </div>
                )}
            </div>
            <button
                onClick={executeFunction}
                disabled={isLoading}
                className="mt-4 w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
            >
                {isLoading ? 'Executing...' : (func.stateMutability === 'view' || func.stateMutability === 'pure' ? 'Query' : 'Write')}
            </button>
            {result && <pre className="mt-2 p-2 bg-green-100 text-green-800 rounded-md overflow-auto dark:bg-green-900 dark:text-green-100"><code>{result}</code></pre>}
            {error && <pre className="mt-2 p-2 bg-red-100 text-red-800 rounded-md overflow-auto dark:bg-red-900 dark:text-red-100"><code>{error}</code></pre>}
        </div>
    );
}


export default function ContractInteractor({ abi, address, type }) {
    const [contract, setContract] = useState(null);
    const [account, setAccount] = useState(null);
    const [initError, setInitError] = useState(null);
    const [walletError, setWalletError] = useState(null);

    useEffect(() => {
        try {
            setInitError(null);
            const provider = new ethers.JsonRpcProvider(BESU_RPC_URL);
            const contractInstance = new ethers.Contract(address, abi, provider);
            setContract(contractInstance);
        } catch (err) {
            setInitError(err.message || "Gagal menginisialisasi interface kontrak.");
        }
    }, [address, abi]);

    const connectWallet = async () => {
        try {
            setWalletError(null);
            const ethersData = await getEthers();
            if (ethersData) {
                setAccount(await ethersData.signer.getAddress());
            }
        } catch (err) {
            setWalletError(err.message || "Gagal menghubungkan dompet Web3.");
        }
    };

    if (initError) {
        return (
            <div className="p-3 rounded-md bg-red-50 text-red-700 text-sm dark:bg-red-900/30 dark:text-red-300">
                {initError}
            </div>
        );
    }

    if (!contract) {
        return <div>Loading contract...</div>;
    }

    const functions = contract.interface.fragments.filter(frag => frag.type === 'function');
    const readFunctions = functions.filter(func => func.stateMutability === 'view' || func.stateMutability === 'pure');
    const writeFunctions = functions.filter(func => func.stateMutability !== 'view' && func.stateMutability !== 'pure');

    const functionsToDisplay = type === 'read' ? readFunctions : writeFunctions;

    return (
        <div>
            {type === 'write' && !account && (
                <div className="mb-4 text-center space-y-2">
                    <button onClick={connectWallet} className="py-2 px-4 bg-yellow-500 text-white rounded-md hover:bg-yellow-600">
                        Connect Wallet to Write
                    </button>
                    {walletError && (
                        <p className="text-xs text-red-600 dark:text-red-400">{walletError}</p>
                    )}
                </div>
            )}
            {type === 'write' && account && (
                <div className="mb-4 p-2 text-center bg-gray-100 rounded-md dark:bg-gray-700">
                    <p className="text-sm text-gray-800 dark:text-gray-200">Connected as: <span className="font-mono">{account}</span></p>
                </div>
            )}

            {functionsToDisplay.length === 0 && <p>No {type} functions found.</p>}
            
            {functionsToDisplay.map((func, index) => (
                <Function key={index} func={func} contract={contract} contractAddress={address} />
            ))}
        </div>
    );
}
